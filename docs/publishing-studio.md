# Curriculum Publishing Studio

Private, signed-in area for producing the Global Roots curriculum (ages 3–6).
Every page requires a role (admin, editor or reviewer); the database's row-level
security is the authority, and the UI mirrors it.

| Page | What it does | Who can change things |
| --- | --- | --- |
| Dashboard | Workflow counts, objectives vs. the 550 target, weekly/daily plan coverage per level and language | — |
| Calendar | 3 terms × 36 weeks × 12 investigations per level and language; write weekly and Monday–Friday plans from each week | Editors, admins |
| Lesson plans / STEM & AI / Resources | Searchable libraries with filters, Spanish/English versions, workflow history | Editors, admins |
| Competencies | Existing competency editor, import/export (unchanged apart from BrightSteps labels) | Editors, admins |
| BrightSteps | Rubric view, levels 0–4, CSV export | Edited in the competency editor |
| Review | Queue of content and competencies awaiting review or needing changes | Reviewers decide; admins anything |
| Import / export | CSV/JSON for lesson plans, activities and resources, validated, duplicate-safe, drafts only | Editors, admins |
| Structure | Names and descriptions for the 20 domains and 12 investigations | Admins |
| Integrations | KELO SkillRacer, LearnJamaica and others: status, website, notes; KELO mapping counts | Admins |
| Team | Grant and remove roles; you cannot change your own roles | Admins |

## How studio content is stored

No database changes were made. Lesson plans, activities and resources are rows in
the existing `content_items` table, so they keep its approval workflow, history log
and permissions. `content_type` is one of `weekly_plan`, `daily_plan`,
`stem_activity`, `robotics_activity`, `ai_activity`, `resource` (or the older
`lesson`, `activity`, `assessment`, `family_link`).

The table has no columns for language, lesson day or linked competencies, so
`body` holds a small versioned JSON envelope:

```json
{ "gr": 1, "lang": "es", "day": 2, "fields": { "objective": "…" }, "competencies": ["EXP-001"], "translation_of": "<uuid>" }
```

Older plain-text bodies still load as English content. See `src/lib/content.ts`.

**Duplicates.** One weekly plan per level, week and language; one daily plan per
level, week, language and day; activities and resources are unique by title within
a level, week and language. Archived items don't count.

**BrightSteps 0–4** are the competency columns `brightstep_1` … `brightstep_5`.

## Suggested database follow-ups (via Lovable)

These would make the envelope fields first-class but are not required:
- `language`, `day` and `translation_of` columns on `content_items`, with a unique index matching the duplicate rules above.
- A Spanish translation table for competencies (competencies are English-only today).
- Tighten `handle_first_admin` so an empty `user_roles` table can't hand admin to the next sign-up.
