"""Helpers for turning uploaded lesson files into in-app slides and activities."""

import hashlib
import io
import json
import os
import re
import uuid
import zipfile

import base64

import pymupdf
from emergentintegrations.llm.chat import ImageContent, LlmChat, UserMessage
from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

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


MAX_PICTURES = 12
MIN_PICTURE_PX = 80


class _Pictures:
    def __init__(self):
        self.items: list[dict] = []
        self._seen: set[str] = set()

    def add(self, blob: bytes, where: str):
        """Store a picture; return its label (IMG1…) or None when skipped."""
        digest = hashlib.sha1(blob).hexdigest()[:20]
        for it in self.items:
            if it["key"] == digest:
                return it["label"]
        if len(self.items) >= MAX_PICTURES or digest in self._seen:
            return None
        self._seen.add(digest)
        img = Image.open(io.BytesIO(blob))
        if min(img.size) < MIN_PICTURE_PX:
            return None
        webp, _ = _compress(blob)
        small = Image.open(io.BytesIO(blob))
        small.thumbnail((768, 768))
        buf = io.BytesIO()
        small.convert("RGB").save(buf, "JPEG", quality=80)
        label = f"IMG{len(self.items) + 1}"
        self.items.append({"label": label, "key": digest, "where": where, "webp": webp, "preview_b64": base64.b64encode(buf.getvalue()).decode()})
        return label


def _pdf(data: bytes, pics: _Pictures) -> str:
    doc = pymupdf.open(stream=data, filetype="pdf")
    parts = []
    for pno, page in enumerate(doc, 1):
        blocks = [(b[1], b[4].strip()) for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
        for info in page.get_image_info(xrefs=True):
            x0, y0, x1, y1 = info["bbox"]
            if (x1 - x0) < 40 or (y1 - y0) < 40:
                continue
            png = page.get_pixmap(clip=pymupdf.Rect(x0, y0, x1, y1), dpi=150).tobytes("png")
            label = pics.add(png, f"page {pno}")
            if label:
                blocks.append((y0, f"[PICTURE {label}]"))
        blocks.sort(key=lambda b: b[0])
        parts.append(f"--- Page {pno} ---\n" + "\n".join(t for _, t in blocks))
    return "\n".join(parts)


def _pptx(data: bytes, pics: _Pictures) -> str:
    prs = Presentation(io.BytesIO(data))
    parts = []
    for i, slide in enumerate(prs.slides, 1):
        rows = []
        for sh in slide.shapes:
            top = sh.top or 0
            if sh.shape_type == MSO_SHAPE_TYPE.PICTURE and sh.image.ext.lower() in IMAGE_EXTS:
                label = pics.add(sh.image.blob, f"slide {i}")
                if label:
                    rows.append((top, f"[PICTURE {label}]"))
            elif sh.has_text_frame and sh.text_frame.text.strip():
                rows.append((top, sh.text_frame.text))
        rows.sort(key=lambda r: r[0])
        parts.append(f"--- Slide {i} ---\n" + "\n".join(t for _, t in rows))
    return "\n".join(parts)


def _docx(data: bytes, pics: _Pictures) -> str:
    z = zipfile.ZipFile(io.BytesIO(data))
    text = re.sub(r"<[^>]+>", "", z.read("word/document.xml").decode("utf8").replace("</w:p>", "\n"))
    labels = [pics.add(z.read(n), "document") for n in z.namelist()
              if n.startswith("word/media/") and n.rsplit(".", 1)[-1].lower() in IMAGE_EXTS]
    labels = [lb for lb in labels if lb]
    return text + ("\nPictures in this document (in order): " + ", ".join(labels) if labels else "")


def extract_lesson(data: bytes, ext: str):
    """Return (text with [PICTURE IMGn] markers, list of picture dicts)."""
    readers = {"pdf": _pdf, "pptx": _pptx, "docx": _docx}
    if ext not in readers:
        raise ValueError("Only PDF, PowerPoint (.pptx) and Word (.docx) files can become activities")
    pics = _Pictures()
    return readers[ext](data, pics), pics.items


QUIZ_PROMPT = """You turn a primary-school worksheet or lesson into an on-screen activity for Caribbean Grade {grade} students ({subject}).
Return ONLY JSON, no markdown, in this exact shape:
{{"title": str, "instructions": str, "questions": [{{"type": "choice", "question": str, "options": [str, ...], "answer_index": int, "kind": "literal"|"inferential", "image": "IMGn"|null}} | {{"type": "text", "question": str, "hint": str, "sample_answer": str, "image": "IMGn"|null}}]}}
Rules:
- Pictures from the source are attached in order (IMG1, IMG2, …) and marked in the text as [PICTURE IMGn] where they appear. Set "image" to the picture a question refers to ("Look at the picture…") or that sits beside it and helps a young reader; otherwise null. Never use a picture label that does not exist.
- Keep every question from the source, in order, in simple child-friendly wording.
- If the source shows tick boxes or options, use type "choice" and use the source's answer key when present to set answer_index (0-based).
- Writing, drawing, sorting or open questions become type "text"; for drawing ask the child to describe their drawing in words; for sorting ask them to list each group.
- Never invent facts not in the source. Do not include the answer key itself as a question.
Source:
\"\"\"
{text}
\"\"\""""


async def generate_quiz(text: str, grade: int, subject: str, pictures: list[dict]) -> dict:
    chat = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=str(uuid.uuid4()),
                   system_message="You are a careful curriculum assistant that outputs strict JSON.").with_model("anthropic", "claude-sonnet-5-5")
    files = [ImageContent(image_base64=p["preview_b64"]) for p in pictures] or None
    note = ("\nAttached pictures, in order: " + ", ".join(f"{p['label']} ({p['where']})" for p in pictures)) if pictures else ""
    reply = await chat.send_message(UserMessage(text=QUIZ_PROMPT.format(grade=grade, subject=subject, text=text[:20000]) + note, file_contents=files))
    match = re.search(r"\{.*\}", reply, re.S)
    if not match:
        raise ValueError("The AI did not return an activity")
    return json.loads(match.group(0))
