# Global Roots Learning Garden

Build Phase 1 of GLOBAL ROOTS CURRICULUM, an international early childhood curriculum platform for ages 3–6.

Tagline: Caribbean Roots. Global Minds. Future-Ready Learners.

Create:

Professional, responsive homepage.

Secure administrator login.

Private curriculum management dashboard.

Supabase database.

Three developmental levels: Little Explorers (3–4), Little Discoverers (4–5), Little Innovators (5–6).

Curriculum structure supporting 3 terms, 36 weeks, 12 investigations and 20 learning domains.

Content creation, editing and approval workflows.

Production progress tracker.

CSV and JSON import/export.

Use emerald green, ocean blue, sunshine yellow, warm cream and coral. Create a modern, Caribbean-inspired educational design.

Prepare future integration with LearnJamaica.org, KELOSkillRacer.com, Base44, Emergent and Chalkie.

Keep one authoritative curriculum database. Do not fabricate curriculum content or integrations.

Use free-tier-compatible infrastructure. Avoid unnecessary paid services.

Complete and test Phase 1 before adding further functionality.

## Hosting

- **Site**: Cloudflare Workers, deployed automatically on every push to `main` (see `docs/cloudflare-deployment.md`).
- **Database and sign-in**: the project's own Supabase project. Schema lives in `drizzle/migrations/`.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
