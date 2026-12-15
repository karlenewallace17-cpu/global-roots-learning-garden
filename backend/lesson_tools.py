"""Helpers for turning uploaded lesson files into in-app slides and activities."""

import hashlib
import io
import json
import os
import re
import uuid
import zipfile

from emergentintegrations.llm.chat import LlmChat, UserMessage
from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pypdf import PdfReader

IMAGE_EXTS = {"png", "jpg", "jpeg", "gif", "webp", "bmp"}


def _rgb(color):
    try:
        return f"#{color.rgb}" if color and color.type is not None and color.rgb is not None else None
    except (AttributeError, KeyError, ValueError, TypeError):
        return None


def _fill(shape):
    try:
        if shape.fill.type == 1:  # solid
            return _rgb(shape.fill.fore_color)
    except (AttributeError, KeyError, ValueError, TypeError, NotImplementedError):
        return None
    return None


def _paragraphs(tf):
    out = []
    for p in tf.paragraphs:
        text = "".join(r.text for r in p.runs) or p.text
        if not text.strip():
            continue
        run = p.runs[0] if p.runs else None
        size = run.font.size.pt if run is not None and run.font.size else None
        out.append({
            "text": text,
            "size": size,
            "bold": bool(run is not None and run.font.bold),
            "color": _rgb(run.font.color) if run is not None else None,
            "align": {1: "left", 2: "center", 3: "right"}.get(int(p.alignment) if p.alignment is not None else 0, None),
        })
    return out


def _compress(blob: bytes) -> tuple[bytes, str]:
    img = Image.open(io.BytesIO(blob))
    img.thumbnail((1600, 1600))
    buf = io.BytesIO()
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA")
    img.save(buf, "WEBP", quality=80)
    return buf.getvalue(), "image/webp"


def build_slides(data: bytes):
    """Return (slides, images) where images maps asset id -> (bytes, content_type)."""
    prs = Presentation(io.BytesIO(data))
    sw, sh = prs.slide_width, prs.slide_height
    images: dict[str, tuple[bytes, str]] = {}
    slides = []

    def add_image(blob, ext):
        if ext.lower() not in IMAGE_EXTS:
            return None
        key = hashlib.sha1(blob).hexdigest()[:20]
        if key not in images:
            images[key] = _compress(blob)
        return key

    def walk(shapes, items):
        for s in shapes:
            if s.shape_type == MSO_SHAPE_TYPE.GROUP:
                walk(s.shapes, items)
                continue
            if s.width is None or s.height is None or s.left is None:
                continue
            box = {"x": 100 * s.left / sw, "y": 100 * s.top / sh, "w": 100 * s.width / sw, "h": 100 * s.height / sh,
                   "rot": getattr(s, "rotation", 0) or 0}
            if s.shape_type == MSO_SHAPE_TYPE.PICTURE:
                key = add_image(s.image.blob, s.image.ext)
                if key:
                    items.append({**box, "type": "pic", "asset": key})
            elif s.shape_type == MSO_SHAPE_TYPE.MEDIA:
                items.append({**box, "type": "media"})
            else:
                paras = _paragraphs(s.text_frame) if s.has_text_frame else []
                fill = _fill(s)
                if paras or fill:
                    items.append({**box, "type": "text", "paras": paras, "fill": fill})

    for slide in prs.slides:
        items = []
        walk(slide.shapes, items)
        notes = slide.notes_slide.notes_text_frame.text if slide.has_notes_slide and slide.notes_slide.notes_text_frame else ""
        slides.append({"items": items, "notes": notes})
    return {"ratio": sw / sh, "height_pt": sh / 12700, "slides": slides}, images


def extract_text(data: bytes, ext: str) -> str:
    if ext == "pdf":
        return "\n".join((p.extract_text() or "") for p in PdfReader(io.BytesIO(data)).pages)
    if ext == "pptx":
        prs = Presentation(io.BytesIO(data))
        parts = []
        for i, slide in enumerate(prs.slides, 1):
            texts = [sh.text_frame.text for sh in slide.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
            parts.append(f"Slide {i}: " + " | ".join(texts))
        return "\n".join(parts)
    if ext == "docx":
        xml = zipfile.ZipFile(io.BytesIO(data)).read("word/document.xml").decode("utf8")
        return re.sub(r"<[^>]+>", "", xml.replace("</w:p>", "\n"))
    raise ValueError("Only PDF, PowerPoint (.pptx) and Word (.docx) files can become activities")


QUIZ_PROMPT = """You turn a primary-school worksheet or lesson into an on-screen activity for Caribbean Grade {grade} students ({subject}).
Return ONLY JSON, no markdown, in this exact shape:
{{"title": str, "instructions": str, "questions": [{{"type": "choice", "question": str, "options": [str, ...], "answer_index": int, "kind": "literal"|"inferential"}} | {{"type": "text", "question": str, "hint": str, "sample_answer": str}}]}}
Rules:
- Keep every question from the source, in order, in simple child-friendly wording.
- If the source shows tick boxes or options, use type "choice" and use the source's answer key when present to set answer_index (0-based).
- Writing, drawing, sorting or open questions become type "text"; for drawing ask the child to describe their drawing in words; for sorting ask them to list each group.
- Never invent facts not in the source. Do not include the answer key itself as a question.
Source:
\"\"\"
{text}
\"\"\""""


async def generate_quiz(text: str, grade: int, subject: str) -> dict:
    chat = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=str(uuid.uuid4()),
                   system_message="You are a careful curriculum assistant that outputs strict JSON.").with_model("anthropic", "claude-sonnet-5-5")
    reply = await chat.send_message(UserMessage(text=QUIZ_PROMPT.format(grade=grade, subject=subject, text=text[:20000])))
    match = re.search(r"\{.*\}", reply, re.S)
    if not match:
        raise ValueError("The AI did not return an activity")
    return json.loads(match.group(0))
