# GradBridge Autopilot (academic demonstration)
The agent is a bounded, authenticated, single-run tool-calling workflow. Gemini or Ollama Cloud chooses eligible candidates and calls a submission tool. The server, not the model, decides eligibility, consent, limits and database writes. No external university portal, application fee, document upload, admission offer, or background scheduling is included.

## Configure an isolated preview
Use a separate Neon database and a Vercel preview environment with its own database URL and JWT secret. Existing Vercel build configuration runs migrations automatically, so **do not use the production DATABASE_URL for experimental previews**. Migration 007 adds three tables and does not replace existing data. Keep the feature disabled until the team approves it.

Set server-only environment variables:
- AGENT_ENABLED=true (only after setup and approval; otherwise disabled)
- AGENT_DEMO_EMAILS=comma-separated verified test account email addresses for both student and school. Do not use real student information in the demo. Use team-controlled email accounts.
- AI_PROVIDER=gemini
- GEMINI_API_KEY=key from https://aistudio.google.com/apikey
- GEMINI_MODEL=an available function-calling model ID from https://ai.google.dev/gemini-api/docs/models (do not assume availability).
- Alternatively AI_PROVIDER=ollama, OLLAMA_API_KEY and OLLAMA_MODEL=an available cloud tool-calling model from https://ollama.com/search. Local Ollama is not reachable from Vercel.
- RESEND_API_KEY and EMAIL_FROM=authorized sender. A Resend test sender can only send to the service account's permitted test recipient; a verified sender domain is needed for wider delivery. Never expose keys in VITE_ variables or commit them.

## Demo procedure
1. Register a test school and test student using allowlisted, team-controlled addresses. Use synthetic academic information.
2. Sign in as the school, create a program with a future deadline, known requirements and annual tuition, and opt in via Applications. The real and fictional read-only catalog accounts are not participants.
3. Sign in as the student and save a matching profile including budget. Open Autopilot. Set a limit (1–3), budget and match threshold, read the consent statement, authorize and run.
4. Inspect the recorded tools, internal receipts and email status in execution history. Open the school's Applications page to verify the same receipt. Resend acceptance is not proof of inbox delivery; check the recipient inbox separately.
5. Try an expired deadline, missing budget, insufficient GPA, a disabled school, a duplicate application and an unallowlisted account; these must not result in unauthorized submissions.

## Technical controls
Candidates are prefiltered with the current readiness and matching engines; all five readiness checks must be met with full coverage. Budget and preferred countries are enforced. The model receives only candidate UUIDs, match scores and tuition, never identity, documents or passwords. The backend rechecks the current saved profile and locked program participation inside a transaction. A unique student/program constraint prevents duplicate internal applications. One active run, a one-minute cooldown, five runs/day and a maximum of three applications per run limit cost and side effects. Only two tools are exposed: list_candidates and submit_applications. The email is generated from stored receipts and sent to the allowlisted account email; provider acceptance, rejection and uncertainty are distinct states. Runs are bounded, not durable background jobs; an interrupted run is marked on the next attempt after five minutes. A partially completed run can retain committed receipts. No retries of uncertain email delivery are automatic.

## Tests
Run npm --prefix Backend test, npm --prefix Backend run test:db (dedicated test database), npm run lint, npm run build. Agent unit tests use stubbed model responses, not live keys. A live preview acceptance test is required for database persistence, school isolation, provider calls and actual email delivery. Do not merge solely on the basis of mock tests.
