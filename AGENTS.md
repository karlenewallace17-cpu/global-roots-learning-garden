## Hosting and database

This app is independent of Lovable. It runs on Cloudflare Workers (auto-deploys from `main`)
and uses its own Supabase project (`quvvbqnprdkdbfysidzy`, org "CXC EXAM PREP").

- **Database changes**: add a new numbered SQL file under `drizzle/migrations/`, apply it in the
  Supabase SQL editor (inside `begin; … commit;`), then regenerate `src/integrations/supabase/types.ts`.
  Never edit an applied migration.
- **Secrets**: never commit a service-role or `sb_secret_` key; only the publishable key belongs in `.env`.
- Don't force-push or rewrite history on `main`.

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.
