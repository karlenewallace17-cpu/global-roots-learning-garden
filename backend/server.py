import asyncio
import os
import logging
import random
import re
import string
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, ConfigDict, Field, conint, model_validator
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.ladder import DOMAINS, FOCUS_SKILLS, make_check
    from backend.seed_data import build_seed
    from backend.storage import APP_NAME, get_object, put_object
    from backend import lesson_tools
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from ladder import DOMAINS, FOCUS_SKILLS, make_check
    from seed_data import build_seed
    from storage import APP_NAME, get_object, put_object
    import lesson_tools

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
              IndexModel([("class_id", ASCENDING)], name="class_id")],
    "classes": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                IndexModel([("code", ASCENDING)], name="code", unique=True),
                IndexModel([("teacher_id", ASCENDING)], name="teacher_id")],
    "curriculum": [IndexModel([("grade", ASCENDING), ("week", ASCENDING), ("subject", ASCENDING)], name="gws", unique=True),
                   IndexModel([("term", ASCENDING)], name="term")],
    "work": [IndexModel([("user_id", ASCENDING), ("kind", ASCENDING), ("grade", ASCENDING), ("week", ASCENDING)], name="ukgw", unique=True)],
    "ladder_progress": [IndexModel([("user_id", ASCENDING), ("domain", ASCENDING)], name="ud", unique=True)],
    "ladder_checks": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "notes": [IndexModel([("student_id", ASCENDING), ("created_at", DESCENDING)], name="student_created")],
    "resources": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                  IndexModel([("grade", ASCENDING), ("week", ASCENDING), ("subject", ASCENDING)], name="gws")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def term_of(week: int) -> int:
    return (week - 1) // 12 + 1


# ---------- auth / roles ----------
async def current_member(user: dict = Depends(require_user)) -> dict:
    doc = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return doc or {"user_id": user["user_id"], "role": None}


def require_role(role: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member.get("role") != role:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


teacher_only = require_role("teacher")
student_only = require_role("student")


def _clerk_email(user_id: str) -> str:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    emails = r.json().get("email_addresses") or []
    return emails[0]["email_address"] if emails else ""


class OnboardIn(BaseModel):
    role: Literal["student", "teacher"]
    name: str = Field(min_length=1, max_length=80)
    grade: Optional[conint(ge=1, le=6)] = None


class ProfileIn(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    grade: Optional[conint(ge=1, le=6)] = None


async def _class_summary(class_id):
    if not class_id:
        return None
    return await db.classes.find_one({"id": class_id}, {"_id": 0, "id": 1, "name": 1, "code": 1, "teacher_name": 1})


@api.get("/me")
async def me(member: dict = Depends(current_member)):
    return {**member, "class": await _class_summary(member.get("class_id"))}


@api.post("/me/onboard")
async def onboard(body: OnboardIn, member: dict = Depends(current_member)):
    if member.get("role"):
        raise HTTPException(status_code=400, detail="Role already chosen")
    if body.role == "student" and not body.grade:
        raise HTTPException(status_code=422, detail="Students must choose a grade")
    email = await run_in_threadpool(_clerk_email, member["user_id"])
    doc = {"user_id": member["user_id"], "role": body.role, "name": body.name.strip(), "email": email,
           "grade": body.grade, "class_id": None, "focus_skill": None, "created_at": now_iso()}
    await db.users.update_one({"user_id": member["user_id"]}, {"$setOnInsert": doc}, upsert=True)
    return await db.users.find_one({"user_id": member["user_id"]}, {"_id": 0})


@api.patch("/me")
async def update_me(body: ProfileIn, member: dict = Depends(current_member)):
    if not member.get("role"):
        raise HTTPException(status_code=400, detail="Finish onboarding first")
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if upd:
        await db.users.update_one({"user_id": member["user_id"]}, {"$set": upd})
    return await db.users.find_one({"user_id": member["user_id"]}, {"_id": 0})


# ---------- classes ----------
class ClassIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    grade: conint(ge=1, le=6)


class JoinIn(BaseModel):
    code: str = Field(min_length=4, max_length=10)


class FocusIn(BaseModel):
    focus_skill: Optional[str] = None


class NoteIn(BaseModel):
    note: str = Field(min_length=1, max_length=1000)
    check_type: Literal["oral", "fact", "classwork"] = "oral"
    ready: bool = False
    skill: Optional[str] = None


def _code() -> str:
    return "".join(random.choices(string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789", k=6))


@api.post("/classes")
async def create_class(body: ClassIn, t: dict = Depends(teacher_only)):
    for _ in range(5):
        doc = {"id": str(uuid.uuid4()), "code": _code(), "name": body.name.strip(), "grade": body.grade,
               "teacher_id": t["user_id"], "teacher_name": t["name"], "created_at": now_iso()}
        if not await db.classes.find_one({"code": doc["code"]}):
            await db.classes.insert_one(doc)
            doc.pop("_id", None)
            return doc
    raise HTTPException(status_code=500, detail="Could not create a class code")


@api.get("/classes")
async def list_classes(t: dict = Depends(teacher_only)):
    classes = await db.classes.find({"teacher_id": t["user_id"]}, {"_id": 0}).sort("created_at", 1).to_list(100)
    for c in classes:
        c["student_count"] = await db.users.count_documents({"class_id": c["id"], "role": "student"})
    return classes


@api.post("/classes/join")
async def join_class(body: JoinIn, s: dict = Depends(student_only)):
    c = await db.classes.find_one({"code": body.code.strip().upper()}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Class code not found")
    await db.users.update_one({"user_id": s["user_id"]}, {"$set": {"class_id": c["id"]}})
    return {"id": c["id"], "name": c["name"], "code": c["code"], "teacher_name": c["teacher_name"]}


async def _own_class(class_id: str, t: dict) -> dict:
    c = await db.classes.find_one({"id": class_id, "teacher_id": t["user_id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Class not found")
    return c


async def _own_student(class_id: str, student_id: str, t: dict) -> dict:
    await _own_class(class_id, t)
    s = await db.users.find_one({"user_id": student_id, "class_id": class_id, "role": "student"}, {"_id": 0})
    if not s:
        raise HTTPException(status_code=404, detail="Student not found")
    return s


@api.get("/classes/{class_id}/roster")
async def roster(class_id: str, t: dict = Depends(teacher_only)):
    c = await _own_class(class_id, t)
    students = await db.users.find({"class_id": class_id, "role": "student"}, {"_id": 0}).sort("name", 1).to_list(500)
    ids = [s["user_id"] for s in students]
    progress = await db.ladder_progress.find({"user_id": {"$in": ids}}, {"_id": 0, "attempts": 0}).to_list(5000)
    tickets = await db.work.find({"user_id": {"$in": ids}, "kind": "book_ticket"}, {"_id": 0, "user_id": 1, "score": 1, "week": 1, "updated_at": 1}).sort("updated_at", -1).to_list(5000)
    notes = await db.notes.find({"student_id": {"$in": ids}, "teacher_id": t["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(5000)
    for s in students:
        uid = s["user_id"]
        s["ladder"] = {p["domain"]: {k: p.get(k) for k in ("level", "streak", "needs_checkin", "last_score")} for p in progress if p["user_id"] == uid}
        mine = [x for x in tickets if x["user_id"] == uid]
        s["book_tickets"] = mine[:5]
        s["notes"] = [n for n in notes if n["student_id"] == uid][:5]
    return {"class": c, "students": students, "focus_skills": FOCUS_SKILLS}


@api.patch("/classes/{class_id}/students/{student_id}/focus")
async def set_focus(class_id: str, student_id: str, body: FocusIn, t: dict = Depends(teacher_only)):
    await _own_student(class_id, student_id, t)
    if body.focus_skill is not None and body.focus_skill not in FOCUS_SKILLS:
        raise HTTPException(status_code=422, detail="Unknown focus skill")
    await db.users.update_one({"user_id": student_id}, {"$set": {"focus_skill": body.focus_skill}})
    return {"ok": True, "focus_skill": body.focus_skill}


@api.post("/classes/{class_id}/students/{student_id}/notes")
async def add_note(class_id: str, student_id: str, body: NoteIn, t: dict = Depends(teacher_only)):
    await _own_student(class_id, student_id, t)
    doc = {"id": str(uuid.uuid4()), "student_id": student_id, "teacher_id": t["user_id"], "class_id": class_id,
           **body.model_dump(), "created_at": now_iso()}
    await db.notes.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ---------- curriculum ----------
Subject = Literal["math", "ela"]


class TicketItem(BaseModel):
    model_config = ConfigDict(extra="allow")
    question: str
    options: list[str] = Field(min_length=2, max_length=6)
    answer_index: conint(ge=0)
    kind: Literal["literal", "inferential"] = "literal"

    @model_validator(mode="after")
    def _idx(self):
        if self.answer_index >= len(self.options):
            raise ValueError("answer_index is out of range for options")
        return self


class VedicIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    expression: str
    operation: Literal["add", "sub", "mul"]
    operands: list[int] = Field(min_length=2)
    answer: int
    sutra: str = ""
    sutra_name: str = ""
    context: str = ""
    method_steps: list[str] = []
    proof_type: Literal["area", "bond", "compensation"] = "bond"
    proof_prompt: str = ""
    proof_example: str = ""


class RdwIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    problem: str
    answer: Optional[float] = None
    unit: str = ""


class WeekIn(BaseModel):
    model_config = ConfigDict(extra="allow")
    grade: conint(ge=1, le=6)
    week: conint(ge=1, le=36)
    subject: Subject
    title: str = Field(min_length=1)
    theme: str = ""
    vedic: Optional[VedicIn] = None
    rdw: Optional[RdwIn] = None
    passage_title: Optional[str] = None
    passage: Optional[str] = None
    book_ticket: Optional[list[TicketItem]] = None

    @model_validator(mode="after")
    def _subject_fields(self):
        if self.subject == "math" and not (self.vedic or self.rdw):
            raise ValueError("math weeks need a 'vedic' and/or 'rdw' block")
        if self.subject == "ela":
            if not self.passage:
                raise ValueError("ela weeks need a 'passage'")
            if not self.book_ticket or not 3 <= len(self.book_ticket) <= 5:
                raise ValueError("book_ticket needs 3–5 questions")
        return self


class ImportIn(BaseModel):
    weeks: list[dict] = Field(min_length=1, max_length=1000)
    dry_run: bool = False


VEDIC_HIDDEN = {"answer", "method_steps", "proof_example"}


def _strip_answers(doc: dict) -> dict:
    if doc.get("vedic"):
        doc["vedic"] = {k: v for k, v in doc["vedic"].items() if k not in VEDIC_HIDDEN}
    if doc.get("rdw"):
        doc["rdw"] = {k: v for k, v in doc["rdw"].items() if k != "answer"}
    if doc.get("book_ticket"):
        doc["book_ticket"] = [{k: v for k, v in q.items() if k != "answer_index"} for q in doc["book_ticket"]]
    return doc


@api.get("/curriculum")
async def list_curriculum(grade: Optional[int] = Query(None, ge=1, le=6), term: Optional[int] = Query(None, ge=1, le=3),
                          week: Optional[int] = Query(None, ge=1, le=36), subject: Optional[Subject] = None,
                          member: dict = Depends(current_member)):
    f = {k: v for k, v in {"grade": grade, "term": term, "week": week, "subject": subject}.items() if v is not None}
    proj = {"_id": 0, "grade": 1, "week": 1, "term": 1, "subject": 1, "title": 1, "theme": 1, "is_sample": 1, "source": 1,
            "reading_focus": 1, "vedic.sutra_name": 1, "vedic.expression": 1, "passage_title": 1}
    return await db.curriculum.find(f, proj).sort([("grade", 1), ("week", 1), ("subject", 1)]).to_list(500)


@api.get("/curriculum/week")
async def get_week(grade: int = Query(..., ge=1, le=6), week: int = Query(..., ge=1, le=36), subject: Subject = Query(...),
                   member: dict = Depends(current_member)):
    doc = await db.curriculum.find_one({"grade": grade, "week": week, "subject": subject}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="No content for this week yet")
    return doc if member.get("role") == "teacher" else _strip_answers(doc)


@api.get("/curriculum/coverage")
async def coverage(t: dict = Depends(teacher_only)):
    rows = await db.curriculum.aggregate([{"$group": {"_id": {"grade": "$grade", "subject": "$subject"}, "weeks": {"$push": "$week"}}}]).to_list(100)
    return [{"grade": r["_id"]["grade"], "subject": r["_id"]["subject"], "weeks": sorted(r["weeks"])} for r in rows]


@api.post("/curriculum/import")
async def import_curriculum(body: ImportIn, t: dict = Depends(teacher_only)):
    valid, errors = [], []
    for i, raw in enumerate(body.weeks):
        try:
            w = WeekIn.model_validate(raw)
        except Exception as e:
            errors.append({"index": i, "error": str(e).split("\n", 1)[-1][:400]})
            continue
        doc = w.model_dump(exclude_none=True)
        doc.update({"term": term_of(w.week), "is_sample": bool(raw.get("is_sample", False)),
                    "source": raw.get("source") or f"Imported by {t['name']}", "updated_at": now_iso()})
        valid.append(doc)
    inserted = updated = 0
    if not body.dry_run:
        for doc in valid:
            res = await db.curriculum.replace_one({"grade": doc["grade"], "week": doc["week"], "subject": doc["subject"]}, doc, upsert=True)
            inserted += 1 if res.upserted_id else 0
            updated += 0 if res.upserted_id else 1
    return {"valid": len(valid), "inserted": inserted, "updated": updated, "errors": errors, "dry_run": body.dry_run}


@api.get("/curriculum/export")
async def export_curriculum(t: dict = Depends(teacher_only)):
    return {"weeks": await db.curriculum.find({}, {"_id": 0}).sort([("grade", 1), ("week", 1), ("subject", 1)]).to_list(1000)}


# ---------- student work ----------
class WorkKey(BaseModel):
    grade: conint(ge=1, le=6)
    week: conint(ge=1, le=36)


class VedicWorkIn(WorkKey):
    mental_answer: int
    proof: dict = {}


class RdwWorkIn(WorkKey):
    read_notes: str = Field("", max_length=4000)
    draw_notes: str = Field("", max_length=4000)
    draw_sketch: str = Field("", max_length=400000)
    equation: str = Field("", max_length=500)
    answer: Optional[float] = None
    sentence: str = Field("", max_length=1000)
    reflection: str = Field("", max_length=4000)


class SeminarWorkIn(WorkKey):
    responses: dict[str, str] = {}
    self_check: dict[str, bool] = {}
    goal: str = Field("", max_length=500)


class TicketWorkIn(WorkKey):
    answers: list[int]
    book_title: str = Field("", max_length=200)


async def _week_doc(grade, week, subject):
    doc = await db.curriculum.find_one({"grade": grade, "week": week, "subject": subject}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="No content for this week yet")
    return doc


async def _save_work(member, kind, body: WorkKey, data: dict):
    key = {"user_id": member["user_id"], "kind": kind, "grade": body.grade, "week": body.week}
    await db.work.update_one(key, {"$set": {**data, "updated_at": now_iso()}, "$inc": {"attempts": 1},
                                   "$setOnInsert": {"created_at": now_iso()}}, upsert=True)
    return await db.work.find_one(key, {"_id": 0})


@api.post("/work/vedic")
async def submit_vedic(body: VedicWorkIn, member: dict = Depends(current_member)):
    doc = await _week_doc(body.grade, body.week, "math")
    if not doc.get("vedic"):
        raise HTTPException(status_code=404, detail="No Vedic card this week")
    v = doc["vedic"]
    correct = body.mental_answer == v["answer"]
    saved = await _save_work(member, "vedic", body, {"mental_answer": body.mental_answer, "proof": body.proof, "correct": correct})
    if correct:
        saved["reveal"] = {"method_steps": v.get("method_steps", []), "proof_example": v.get("proof_example", "")}
    return saved


@api.post("/work/rdw")
async def submit_rdw(body: RdwWorkIn, member: dict = Depends(current_member)):
    doc = await _week_doc(body.grade, body.week, "math")
    expected = (doc.get("rdw") or {}).get("answer")
    correct = None if expected is None or body.answer is None else abs(body.answer - expected) < 1e-9
    data = body.model_dump(exclude={"grade", "week"})
    return await _save_work(member, "rdw", body, {**data, "correct": correct})


@api.post("/work/seminar")
async def submit_seminar(body: SeminarWorkIn, member: dict = Depends(current_member)):
    await _week_doc(body.grade, body.week, "ela")
    return await _save_work(member, "seminar", body, body.model_dump(exclude={"grade", "week"}))


@api.post("/work/book-ticket")
async def submit_ticket(body: TicketWorkIn, member: dict = Depends(current_member)):
    doc = await _week_doc(body.grade, body.week, "ela")
    ticket = doc.get("book_ticket") or []
    if not ticket:
        raise HTTPException(status_code=404, detail="No Book Ticket this week")
    if len(body.answers) != len(ticket):
        raise HTTPException(status_code=422, detail="Answer every question")
    results = [a == q["answer_index"] for a, q in zip(body.answers, ticket)]
    score = round(100 * sum(results) / len(results))
    return await _save_work(member, "book_ticket", body, {"answers": body.answers, "results": results, "score": score,
                                                          "met_target": score >= 85, "book_title": body.book_title})


@api.get("/work/mine")
async def my_work(grade: int = Query(..., ge=1, le=6), week: int = Query(..., ge=1, le=36), member: dict = Depends(current_member)):
    rows = await db.work.find({"user_id": member["user_id"], "grade": grade, "week": week, "kind": {"$in": ["vedic", "rdw", "seminar", "book_ticket"]}},
                              {"_id": 0, "questions": 0}).to_list(10)
    return {r["kind"]: r for r in rows}


# ---------- mastery ladder ----------
class LadderSubmitIn(BaseModel):
    answers: list[Optional[int]]


async def _progress(uid, domain):
    p = await db.ladder_progress.find_one({"user_id": uid, "domain": domain}, {"_id": 0})
    return p or {"user_id": uid, "domain": domain, "level": 1, "streak": 0, "needs_checkin": False, "last_score": None, "attempts": []}


@api.get("/ladder")
async def ladder(member: dict = Depends(current_member)):
    out = []
    for key, name in DOMAINS.items():
        p = await _progress(member["user_id"], key)
        out.append({**p, "name": name, "attempts": p.get("attempts", [])[-10:]})
    return out


@api.post("/ladder/{domain}/check")
async def new_check(domain: str, member: dict = Depends(current_member)):
    if domain not in DOMAINS:
        raise HTTPException(status_code=404, detail="Unknown domain")
    p = await _progress(member["user_id"], domain)
    questions, answers = make_check(domain, p["level"])
    doc = {"id": str(uuid.uuid4()), "user_id": member["user_id"], "domain": domain, "level": p["level"],
           "questions": questions, "answers": answers, "done": False, "created_at": now_iso()}
    await db.ladder_checks.insert_one(doc)
    return {"id": doc["id"], "domain": domain, "level": p["level"], "questions": questions}


@api.post("/ladder/checks/{check_id}/submit")
async def submit_check(check_id: str, body: LadderSubmitIn, member: dict = Depends(current_member)):
    c = await db.ladder_checks.find_one({"id": check_id, "user_id": member["user_id"]}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Check not found")
    if len(body.answers) != len(c["answers"]):
        raise HTTPException(status_code=422, detail="Answer every question")
    claimed = await db.ladder_checks.update_one({"id": check_id, "user_id": member["user_id"], "done": False}, {"$set": {"done": True}})
    if claimed.modified_count == 0:
        raise HTTPException(status_code=400, detail="This check was already submitted")
    results = [a == b for a, b in zip(body.answers, c["answers"])]
    score = round(100 * sum(results) / len(results))
    p = await _progress(member["user_id"], c["domain"])
    streak = p["streak"] + 1 if score == 100 and c["level"] == p["level"] else 0
    level, unlocked = p["level"], False
    if streak >= 3 and level < 10:
        level, streak, unlocked = level + 1, 0, True
    attempt = {"level": c["level"], "score": score, "at": now_iso()}
    await db.ladder_progress.update_one(
        {"user_id": member["user_id"], "domain": c["domain"]},
        {"$set": {"level": level, "streak": streak, "needs_checkin": score < 60, "last_score": score},
         "$push": {"attempts": {"$each": [attempt], "$slice": -50}}}, upsert=True)
    await db.ladder_checks.update_one({"id": check_id}, {"$set": {"score": score}})
    return {"score": score, "results": results, "correct_answers": c["answers"], "level": level, "streak": streak,
            "unlocked": unlocked, "needs_checkin": score < 60}


# ---------- lesson library (uploaded lesson files) ----------
MIME_TYPES = {
    "pdf": "application/pdf",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "ppt": "application/vnd.ms-powerpoint",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "doc": "application/msword",
    "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
    "mp3": "audio/mpeg", "mp4": "video/mp4",
}
MAX_FILE_BYTES = 30 * 1024 * 1024
ResourceKind = Literal["slides", "worksheet", "answer_key", "other"]
Audience = Literal["all", "teachers"]


class ResourcePatch(BaseModel):
    grade: Optional[conint(ge=1, le=6)] = None
    week: Optional[conint(ge=1, le=36)] = None
    subject: Optional[Subject] = None
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    kind: Optional[ResourceKind] = None
    audience: Optional[Audience] = None


def _visible(member: dict) -> dict:
    base = {"is_deleted": False}
    if member.get("role") == "teacher":
        return base
    return {**base, "$or": [{"audience": "all"}, {"quiz.published": True}]}


def _summary(r: dict, member: dict) -> dict:
    r = {k: v for k, v in r.items() if k not in ("_id", "storage_path", "slide_assets", "slides", "quiz")} | {
        "slide_count": len((r.get("slides") or {}).get("slides", [])),
        "quiz_status": None if not r.get("quiz") else ("published" if r["quiz"].get("published") else "draft"),
    }
    r["file_locked"] = member.get("role") != "teacher" and r["audience"] != "all"
    if member.get("role") != "teacher" and r["quiz_status"] == "draft":
        r["quiz_status"] = None
    return r


async def _read_file(r: dict) -> bytes:
    try:
        data, _ = await run_in_threadpool(get_object, r["storage_path"])
    except requests.HTTPError:
        raise HTTPException(status_code=502, detail="Could not fetch the file from storage. Please try again.")
    return data


async def build_resource_slides(r: dict, data: bytes) -> int:
    deck, images = await run_in_threadpool(lesson_tools.build_slides, data)
    assets = {}
    for key, (blob, ctype) in images.items():
        res = await run_in_threadpool(put_object, f"{APP_NAME}/lessons/assets/{r['id']}/{key}.webp", blob, ctype)
        assets[key] = res["path"]
    await db.resources.update_one({"id": r["id"]}, {"$set": {"slides": deck, "slide_assets": assets}})
    return len(deck["slides"])


async def store_resource(data: bytes, filename: str, meta: dict, uploader: dict) -> dict:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in MIME_TYPES:
        raise HTTPException(status_code=415, detail=f"File type .{ext or '?'} is not supported")
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File is larger than 30 MB")
    path = f"{APP_NAME}/lessons/{uuid.uuid4()}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, MIME_TYPES[ext])
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 502
        raise HTTPException(status_code=502, detail=f"File storage rejected the upload ({code}). Please try again later.")
    doc = {"id": str(uuid.uuid4()), **meta, "term": term_of(meta["week"]), "storage_path": result["path"],
           "original_filename": filename, "ext": ext, "content_type": MIME_TYPES[ext], "size": len(data),
           "uploaded_by": uploader["user_id"], "uploaded_by_name": uploader.get("name", ""), "is_deleted": False,
           "created_at": now_iso()}
    await db.resources.insert_one(doc.copy())
    return doc


@api.post("/resources")
async def upload_resource(file: UploadFile = File(...), grade: int = Form(..., ge=1, le=6), week: int = Form(..., ge=1, le=36),
                          subject: Subject = Form(...), title: str = Form(""), kind: ResourceKind = Form("other"),
                          audience: Audience = Form("all"), t: dict = Depends(teacher_only)):
    data = await file.read()
    name = file.filename or "lesson"
    meta = {"grade": grade, "week": week, "subject": subject, "kind": kind, "audience": "teachers" if kind == "answer_key" else audience,
            "title": (title.strip() or name.rsplit(".", 1)[0])[:160]}
    doc = await store_resource(data, name, meta, t)
    if doc["ext"] == "pptx":
        try:
            await build_resource_slides(doc, data)
        except Exception as exc:  # the file is saved; the in-app preview can be rebuilt later
            logger.error("slide preview failed for %s: %s", doc["id"], exc)
    return _summary(await db.resources.find_one({"id": doc["id"]}), t)


@api.get("/resources")
async def list_resources(grade: Optional[int] = Query(None, ge=1, le=6), week: Optional[int] = Query(None, ge=1, le=36),
                         term: Optional[int] = Query(None, ge=1, le=3), subject: Optional[Subject] = None,
                         member: dict = Depends(current_member)):
    f = {k: v for k, v in {"grade": grade, "week": week, "term": term, "subject": subject}.items() if v is not None}
    proj = {"_id": 0, "storage_path": 0, "slide_assets": 0}
    rows = await db.resources.find({**f, **_visible(member)}, proj).sort([("grade", 1), ("week", 1), ("created_at", 1)]).to_list(1000)
    return [_summary(r, member) for r in rows]


@api.get("/resources/{rid}")
async def get_resource(rid: str, member: dict = Depends(current_member)):
    r = await db.resources.find_one({"id": rid, **_visible(member)}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="File not found")
    return _summary(r, member)


@api.post("/resources/{rid}/slides")
async def rebuild_slides(rid: str, t: dict = Depends(teacher_only)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False, "ext": "pptx"}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="PowerPoint file not found")
    try:
        count = await build_resource_slides(r, await _read_file(r))
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("slide preview failed for %s: %s", rid, exc)
        raise HTTPException(status_code=422, detail="This PowerPoint could not be turned into a slide preview")
    return {"slide_count": count}


@api.get("/resources/{rid}/slides")
async def get_slides(rid: str, member: dict = Depends(current_member)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False, "slides": {"$exists": True}}, {"_id": 0, "slides": 1, "audience": 1})
    if not r or (member.get("role") != "teacher" and r["audience"] != "all"):
        raise HTTPException(status_code=404, detail="No slide preview for this file")
    deck = r["slides"]
    if member.get("role") != "teacher":
        deck = {**deck, "slides": [{**s, "notes": ""} for s in deck["slides"]]}
    return deck


@api.get("/resources/{rid}/asset/{key}")
async def get_slide_asset(rid: str, key: str, member: dict = Depends(current_member)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False}, {"_id": 0, "slide_assets": 1, "quiz_assets": 1, "audience": 1, "quiz.published": 1})
    r = r or {}
    teacher = member.get("role") == "teacher"
    path = None
    if key in (r.get("slide_assets") or {}) and (teacher or r["audience"] == "all"):
        path = r["slide_assets"][key]
    elif key in (r.get("quiz_assets") or {}) and (teacher or (r.get("quiz") or {}).get("published")):
        path = r["quiz_assets"][key]
    if not path:
        raise HTTPException(status_code=404, detail="Image not found")
    try:
        data, _ = await run_in_threadpool(get_object, path)
    except requests.HTTPError:
        raise HTTPException(status_code=502, detail="Could not fetch the image")
    return Response(content=data, media_type="image/webp", headers={"Cache-Control": "private, max-age=86400"})


class QuizQ(BaseModel):
    type: Literal["choice", "text"]
    question: str = Field(min_length=1, max_length=600)
    options: list[str] = []
    answer_index: Optional[int] = None
    kind: Literal["literal", "inferential"] = "literal"
    hint: str = ""
    sample_answer: str = ""
    image: Optional[str] = Field(default=None, max_length=40)

    @model_validator(mode="after")
    def _choice(self):
        if self.type == "choice":
            correct = self.options[self.answer_index] if self.answer_index is not None and 0 <= self.answer_index < len(self.options) else None
            kept = [i for i, o in enumerate(self.options) if o.strip()]
            if self.answer_index not in kept:
                raise ValueError("choice questions need a correct answer")
            self.answer_index = kept.index(self.answer_index)
            self.options = [self.options[i] for i in kept]
            if len(self.options) < 2 or correct is None:
                raise ValueError("choice questions need at least 2 options")
        return self


class QuizIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    instructions: str = Field("", max_length=1000)
    questions: list[QuizQ] = Field(min_length=1, max_length=30)
    published: bool = False


class QuizSubmitIn(BaseModel):
    answers: list[Optional[int | str]]


@api.post("/resources/{rid}/quiz/generate")
async def generate_quiz(rid: str, t: dict = Depends(teacher_only)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="File not found")
    try:
        text, pictures = await run_in_threadpool(lesson_tools.extract_lesson, await _read_file(r), r["ext"])
    except ValueError as e:
        raise HTTPException(status_code=415, detail=str(e))
    if len(re.sub(r"\[PICTURE IMG\d+\]|--- (Page|Slide) \d+ ---", "", text).strip()) < 30:
        raise HTTPException(status_code=422, detail="Couldn't find readable text in this file (scanned pages can't be read yet)")
    assets = dict(r.get("quiz_assets") or {})
    for p in pictures:
        if p["key"] not in assets:
            res = await run_in_threadpool(put_object, f"{APP_NAME}/lessons/assets/{rid}/q_{p['key']}.webp", p["webp"], "image/webp")
            assets[p["key"]] = res["path"]
    label_to_key = {p["label"]: p["key"] for p in pictures}
    try:
        raw = await lesson_tools.generate_quiz(text, r["grade"], "Math" if r["subject"] == "math" else "English Language Arts", pictures)
        valid = []
        for q in raw.get("questions", []):
            q["image"] = label_to_key.get(q.get("image") or "")
            try:
                valid.append(QuizQ.model_validate(q))
            except Exception:
                continue
        quiz = QuizIn(title=raw.get("title") or r["title"], instructions=raw.get("instructions", "")[:1000], questions=valid, published=False)
    except Exception as exc:
        logger.error("quiz generation failed for %s: %s", rid, exc)
        raise HTTPException(status_code=502, detail="The AI couldn't build an activity from this file. Please try again.")
    await db.resources.update_one({"id": rid}, {"$set": {"quiz": {**quiz.model_dump(), "updated_at": now_iso()}, "quiz_assets": assets}})
    return {**quiz.model_dump(), "images": list(assets)}


@api.put("/resources/{rid}/quiz")
async def save_quiz(rid: str, body: QuizIn, t: dict = Depends(teacher_only)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False}, {"_id": 0, "quiz_assets": 1})
    if not r:
        raise HTTPException(status_code=404, detail="File not found")
    assets = r.get("quiz_assets") or {}
    for q in body.questions:
        if q.image and q.image not in assets:
            q.image = None
    await db.resources.update_one({"id": rid}, {"$set": {"quiz": {**body.model_dump(), "updated_at": now_iso()}}})
    return {**body.model_dump(), "images": list(assets)}


@api.get("/resources/{rid}/quiz")
async def get_quiz(rid: str, member: dict = Depends(current_member)):
    teacher = member.get("role") == "teacher"
    f = {"id": rid, "is_deleted": False, "quiz": {"$exists": True}, **({} if teacher else {"quiz.published": True})}
    r = await db.resources.find_one(f, {"_id": 0, "quiz": 1, "quiz_assets": 1})
    if not r:
        raise HTTPException(status_code=404, detail="No activity for this file yet")
    quiz = r["quiz"]
    if not teacher:
        return {**quiz, "questions": [{k: v for k, v in q.items() if k not in ("answer_index", "sample_answer")} for q in quiz["questions"]]}
    return {**quiz, "images": list(r.get("quiz_assets") or {})}


@api.get("/resources/{rid}/quiz/mine")
async def my_quiz_work(rid: str, member: dict = Depends(current_member)):
    w = await db.work.find_one({"user_id": member["user_id"], "kind": f"quiz_{rid}"}, {"_id": 0, "questions": 0}, sort=[("updated_at", -1)])
    return w or {}


@api.get("/resources/{rid}/submissions")
async def quiz_submissions(rid: str, t: dict = Depends(teacher_only)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False}, {"_id": 0, "quiz": 1})
    if not r or not r.get("quiz"):
        raise HTTPException(status_code=404, detail="No activity for this file yet")
    classes = await db.classes.find({"teacher_id": t["user_id"]}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
    names = {c["id"]: c["name"] for c in classes}
    students = await db.users.find({"class_id": {"$in": list(names)}, "role": "student"},
                                   {"_id": 0, "user_id": 1, "name": 1, "grade": 1, "class_id": 1}).sort("name", 1).to_list(1000)
    works = await db.work.find({"kind": f"quiz_{rid}", "user_id": {"$in": [s["user_id"] for s in students]}}, {"_id": 0}).to_list(1000)
    by_user = {w["user_id"]: w for w in works}
    rows = [{**s, "class_name": names.get(s["class_id"], ""), "work": by_user.get(s["user_id"])} for s in students]
    return {"quiz": r["quiz"], "classes": classes, "students": rows}


@api.post("/resources/{rid}/quiz/submit")
async def submit_quiz(rid: str, body: QuizSubmitIn, member: dict = Depends(current_member)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False, "quiz.published": True}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="No activity for this file yet")
    qs = r["quiz"]["questions"]
    if len(body.answers) != len(qs):
        raise HTTPException(status_code=422, detail="Answer every question")
    results = [(a == q["answer_index"]) if q["type"] == "choice" else None for a, q in zip(body.answers, qs)]
    graded = [x for x in results if x is not None]
    score = round(100 * sum(graded) / len(graded)) if graded else None
    key = WorkKey(grade=r["grade"], week=r["week"])
    snapshot = [{"type": q["type"], "question": q["question"], "options": q.get("options", []), "answer_index": q.get("answer_index")} for q in qs]
    saved = await _save_work(member, f"quiz_{rid}", key, {"answers": body.answers, "results": results, "score": score,
                                                          "met_target": score is None or score >= 85, "resource_title": r["title"],
                                                          "questions": snapshot})
    saved.pop("questions", None)
    saved["sample_answers"] = [q.get("sample_answer", "") for q in qs]
    return saved


@api.get("/resources/{rid}/file")
async def download_resource(rid: str, member: dict = Depends(current_member)):
    r = await db.resources.find_one({"id": rid, "is_deleted": False, **({} if member.get("role") == "teacher" else {"audience": "all"})}, {"_id": 0})
    if not r:
        raise HTTPException(status_code=404, detail="File not found")
    try:
        data, _ = await run_in_threadpool(get_object, r["storage_path"])
    except requests.HTTPError:
        raise HTTPException(status_code=502, detail="Could not fetch the file from storage. Please try again.")
    from urllib.parse import quote
    ascii_name = r["original_filename"].encode("ascii", "ignore").decode().replace('"', "") or f"lesson.{r['ext']}"
    disp = f"inline; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(r['original_filename'])}"
    return Response(content=data, media_type=r["content_type"], headers={"Content-Disposition": disp})


@api.patch("/resources/{rid}")
async def update_resource(rid: str, body: ResourcePatch, t: dict = Depends(teacher_only)):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if "week" in upd:
        upd["term"] = term_of(upd["week"])
    res = await db.resources.find_one_and_update({"id": rid, "is_deleted": False}, {"$set": upd},
                                                 projection={"_id": 0, "storage_path": 0, "slide_assets": 0}, return_document=True)
    if not res:
        raise HTTPException(status_code=404, detail="File not found")
    return _summary(res, t)


@api.delete("/resources/{rid}")
async def delete_resource(rid: str, t: dict = Depends(teacher_only)):
    res = await db.resources.update_one({"id": rid, "is_deleted": False}, {"$set": {"is_deleted": True}})
    if res.modified_count == 0:
        raise HTTPException(status_code=404, detail="File not found")
    return {"ok": True}


@api.get("/focus-skills")
async def focus_skills():
    return FOCUS_SKILLS


app.include_router(api)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


async def seed_curriculum():
    for doc in build_seed():
        await db.curriculum.update_one({"grade": doc["grade"], "week": doc["week"], "subject": doc["subject"]},
                                       {"$setOnInsert": {**doc, "updated_at": now_iso()}}, upsert=True)


@app.on_event("startup")
async def startup():
    await ensure_indexes()
    await seed_curriculum()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
