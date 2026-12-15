# Global Roots: Gifted & Talented Studio — PRD

## Original problem statement
Build a responsive full-stack web application called "Global Roots: Gifted & Talented Studio" for Caribbean primary students (Grades 1–6) and teachers, covering a 36-week enrichment curriculum (3 terms × 12 weeks).
1. Tech & Roles: React frontend, FastAPI backend, MongoDB. Google/email auth with Student and Teacher roles. Teacher JSON Bulk-Import tool to upload all 36 weeks of Grade 1–6 curriculum without hardcoding. Seed Grades 1–6 Term 1 (Weeks 1–3) sample data.
2. Visual: warm Caribbean academic theme — Emerald #007F4E, Ocean Blue #0072A3, Sunshine #F7CC4B, Coral #ED7665, Cream #FDF6E8. Fast one-tap navigation, printable views for low-tech classrooms.
3. Student: Weekly Extension Hub (filter Grade/Term/Week/Subject); Vedic Math "Speed + Proof" Lab (untimed problem, Singapore area model/proof, Beejank checker); Untimed Mastery Ladder (Levels 1–10/domain, unlock after 3 consecutive 100%); RDW + Reflection Mat (4 steps); ELA Socratic Seminar & Book Ticket (5 framing questions, frames, 3–5 question ticket ≥85%, no points/leaderboards).
4. Teacher: Class Roster & Focus-Skill Grouping Board with 1-minute oral/fact check notes; one-click printable Vedic Card / RDW Mat / Book Ticket.
Follow-up: user uploaded "Who Am I?" slides (pptx) + worksheet (pdf): "I want these to be used for lesson I have a lot more."

## User choices
Each person picks their role at onboarding; students join via teacher class code; reflections text-only; sample content based on uploaded docs (G&T Extension Pack, English G4–6 scope & sequence).

## Architecture
- Backend FastAPI `server.py` (+ `clerk_auth.py`, `ladder.py`, `seed_data.py`, `storage.py`). Collections: users, classes, curriculum, work, ladder_progress, ladder_checks, notes, resources.
- Auth: Emergent-managed Clerk (email + Google). Role stored in `users`.
- Files: Emergent Object Storage; lesson files served only through backend; "teachers only" files hidden from students.
- Frontend React + Tailwind, Plus Jakarta Sans / Fraunces, print CSS.

## Implemented (2026-12-15)
- All MVP features above; 36 seeded weeks (G1–6, W1–3, math+ela); Bulk import with validation, template, export, coverage grid.
- Lesson Library: teacher multi-file upload (PDF/PPTX/DOCX/images/audio/video ≤30MB) tagged grade/week/subject, kind, audience; re-tag/remove; files appear on Seminar/Vedic/RDW pages for that week. "Who Am I?" slides (all) + worksheet with answer key (teachers only) attached to Grade 1 · Week 1 · ELA.
- Review fixes: students no longer receive Vedic steps/proof before solving; ELA imports require a 3–5 question Book Ticket; ladder checks claimed atomically (no double submit); stale week loads ignored.
- In-app slide preview for .pptx (positioned text/images, thumbnails, Present fullscreen, teacher-only speaker notes).
- AI activities (Claude via Emergent key): teacher turns PDF/PPTX/DOCX into an on-screen activity, edits, publishes; students answer and get scored (≥85% target); works even when the original file is teachers-only. "Who Am I?" activity published.
- Fixes: answer keys always teachers-only; editing options keeps the right answer; Unicode filenames open; speaker notes hidden from students.

## Backlog
- P1: Turn uploaded lesson files into interactive weeks (extract quiz questions into Book Tickets); PPTX in-browser preview.
- P1: Vedic grading should also consider the proof; restore saved area-model on reopen; student detail / note history for teachers; group by ladder level.
- P2: Saved work invalidation when a week is re-imported; CORS tighten to app origin; ELA mastery ladder domain.
