# End-to-end test report

Tested on 7 December 2026 against `main` at `556a3c5`, using Docker containers (`node:22`, `postgres:16`) and seeded synthetic data. The browser checks were run manually with scripted interactions; they are not an automated suite in this repository.

## Automated checks

| Check | Result |
|---|---|
| Backend unit tests (`npm --prefix Backend test`) | 30/30 pass |
| Database integration tests (`npm --prefix Backend run test:db`) | 18/18 pass |
| Lint (`npm run lint`) | 0 warnings, 0 errors |
| Production build (`npm run build`) | Succeeds |

No browser console errors or API log errors were seen.

## Browser flows

- **Student:** log in, matches, what-if (lowering GPA to 3.00 removes 25 points from Data Science), save, compare, add and tick a tracker task, ask the advisor a budget question, send an inquiry, log out.
- **School:** reply to the inquiry; create, edit and delete a program.
- **Other:** registration, empty-form validation, restricted pages when logged out or logged in as a student, the 404 page, and the Programs page at phone width (375 px).

Not tested: saving a profile, editing the campus photo, applying a what-if scenario to the saved profile, and other pages at phone width.

## Findings

1. **Fixed on this branch:** demo catalog listings had no "Contact the school" button and no explanation, while the empty Inquiries page told students to use that button on any program. The program page now explains why, and the Inquiries text is accurate. After the change, lint and build pass, and the demo, official and school-posted program pages and the empty Inquiries page were checked in the browser.
2. **Open:** `npm audit` in `Backend` reports 2 moderate vulnerabilities through `nodemon`, a development-only dependency.
