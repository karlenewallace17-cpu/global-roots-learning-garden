# Auth testing (Emergent-managed Clerk)
See auth skill testing notes: create test users via Clerk Backend API using CLERK_SECRET_KEY from the backend env (never print it),
sessions via /v1/sessions, tokens via /v1/sessions/{id}/tokens, UI sign-in via /v1/sign_in_tokens + window.Clerk.client.signIn.create({strategy:"ticket", ticket}) then window.Clerk.setActive.
Use +clerk_test emails (code 424242). Clerk bot protection blocks headless sign-up; that's expected.
After sign-in, new users see onboarding: pick Student (with grade) or Teacher via POST /api/me/onboard {role,name,grade}.
