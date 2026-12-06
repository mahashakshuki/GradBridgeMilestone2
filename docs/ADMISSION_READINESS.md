# Admission readiness analyzer

## Run and demo

From the repository root, run `npm ci` and `npm run build`.
From Backend, run `npm ci`, `npm run migrate` against the configured PostgreSQL database, and `npm test`. Start the API and frontend using the existing README instructions. For the database suite, use a dedicated `GRADBRIDGE_TEST_DB=gradbridge_test` and run `npm run test:db` from Backend (see existing test setup).

Sign in as a student. Use a program with IELTS minimum 7.0 and a student profile with IELTS 6.5, no qualifying TOEFL, sufficient GPA and annual budget, matching major and a future deadline. Open the program detail page. English is Not met and the action says improve by 0.5. Click Simulate improvements, enable IELTS, and move the slider to 7.0. The backend scenario response changes the criterion to Met without updating the saved profile.

## API

Both routes require a valid student Bearer token. The profile is taken exclusively from the authenticated student ID, not query or body parameters.

- GET /api/programs/:id/readiness — reads the current PostgreSQL profile and program, recomputes results and stores the latest actual snapshot if a profile exists.
- POST /api/programs/:id/readiness/simulate — JSON object containing optional gpa (0–4), ielts (0–9 or null), budget (0–200000 USD or null). Unspecified fields stay unchanged. Invalid values and other keys return 400. Does not update the profile or persist a scenario.
- Missing/invalid IDs, unauthorized callers, wrong roles and archived/missing programs follow the existing API's 400/401/403/404 conventions.

Responses contain score (0–100 or null), coverage (0–100), criteria (key, label, kind, status, reason, action, current, required, weight), gaps, explanations, prioritized actions, evaluatedOn, disclaimer, programId, simulated and hasProfile.

## Scoring

Reuses the existing match-engine weights: field 35, GPA 25, language 15, budget 10, deadline 5 (90 total). Location is a preference, not readiness. Readiness = round(100 × met weight / known weight); coverage = round(100 × known weight / 90). Unknown checks do not count toward either earned or known weight. If no checks are known, score is null. A score of 100 with low coverage is not evidence of overall eligibility. This does not change the existing preference match score.

GPA and English minimums are inclusive; IELTS OR TOEFL can satisfy English. Explicit null languageReq means no test required under the existing listing schema; absent/invalid requirements are unknown. Missing valid scores are unknown. Below-threshold supplied tests are not met on the available evidence, not a definitive rejection. Field fit and tuition budget are planning checks, not formal admission criteria; living costs are not included. Deadline uses UTC calendar date, inclusive of the listed day; confirm local cutoff. Known unmet actions come before unknown or urgency actions, with closed deadlines and language/GPA gaps first.

Migration 002 adds a latest-evaluation JSON snapshot per student/program, with profile deletion cascading. It is not a cache used for decisions: every GET recomputes. The API startup and health check require migration version 2. No live institution data, admission prediction, or acceptance guarantee is implied.
