# Hosting on Cloudflare (independent of Lovable)

The app is a TanStack Start site that builds to a **Cloudflare Worker with static assets**
(`bun run build` → `.output/`). Nothing in the build is Lovable-hosted; the Lovable-specific
runtime hooks in `src/` only activate on Lovable preview domains and are inert elsewhere.

Verified in this repo: the production build runs under Cloudflare's local Worker runtime
(workerd), `wrangler deploy --dry-run` accepts it (≈488 KiB gzipped), and CI re-checks both
on every pull request. It has **not** been deployed to a live Cloudflare account — that needs
your account and credentials.

## 1. Configuration in this repo

| File | Purpose |
| --- | --- |
| `wrangler.jsonc` | Pins the Worker name, compatibility date and `nodejs_compat`. Nitro merges it into `.output/server/wrangler.json` at build time. Change `name` to change the `*.workers.dev` subdomain. |
| `.env.example` | Documents every environment variable. |
| `.github/workflows/ci.yml` | Typecheck, lint, test, build, secret scan and Worker dry-run. |

## 2. Environment variables

All of these are **public** values (Supabase project URL and *publishable* key). Row Level
Security, not secrecy of these values, protects the data.

| Variable | Needed at | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | build | Inlined into the browser bundle |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | build | `sb_publishable_…` only |
| `VITE_SUPABASE_PROJECT_ID` | build | |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID` | runtime (SSR) | Set as Worker variables |

`.env` is committed with these public values, so a Git-connected build works with no extra
setup. **Never** add `SUPABASE_SERVICE_ROLE_KEY` or any `sb_secret_…` value to `.env`, to a
`VITE_*` variable, or to git. If server code ever needs one, store it as an encrypted
Cloudflare secret (`wrangler secret put`).

## 3. Deploy — option A: Git-connected (free, automatic)

In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, choose this
repo, and use:

- **Build command:** `bun install --frozen-lockfile && bun run build`
- **Deploy command:** `bunx wrangler deploy --config .output/server/wrangler.json`
- **Production branch:** `main`

(Dashboard labels change over time; the commands are what matter.) Pushes to `main` then
deploy automatically, and the CI workflow gates pull requests first.

## 4. Deploy — option B: from your computer

```sh
bun install --frozen-lockfile
bun run build
bunx wrangler login
bunx wrangler deploy --config .output/server/wrangler.json
```

## 5. Required follow-up: Supabase auth URLs

Sign-up emails redirect to `<your-origin>/dashboard`. In the Supabase dashboard
(**Authentication → URL Configuration**) set the **Site URL** to your Cloudflare URL or custom
domain and add it (and `https://<domain>/**`) to **Redirect URLs**. Until you do, confirmation
emails will link to the old origin. If the backend is managed through Lovable Cloud and you
cannot reach these settings directly, check how to change them there before cutting over.

## 6. Free-tier notes

Check Cloudflare's current limits before launch. At the time of writing the Workers free plan
allows 100,000 requests/day and a 3 MiB compressed Worker; this app is far under the size limit,
and static asset requests do not count against the request quota. No paid add-ons are used.

## 7. Keeping Lovable sync intact

- Don't force-push or rewrite history on `main` (see `AGENTS.md`).
- Don't hand-edit `drizzle/`, `supabase/migrations/` or any file whose header says it is
  automatically generated (`src/integrations/supabase/*`, `src/routeTree.gen.ts`).
