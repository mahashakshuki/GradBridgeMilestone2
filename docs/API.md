# GradBridge REST API

Base path `/api`. Use JSON for request bodies. Protected endpoints require `Authorization: Bearer <token>`. The server resolves the caller and role from the active PostgreSQL session. Student records are scoped to the authenticated student, and school operations are scoped to programs created by that school account.

| Method and path | Access | Input and success response |
| --- | --- | --- |
| `GET /health` | Public | 200 readiness status |
| `POST /auth/register` | Public | `name, email, password, role` and `schoolName` for a school. 201 with `{user, token}` |
| `POST /auth/login` | Public | `email, password`. 200 with `{user, token}` |
| `GET /auth/me` | Signed in | 200 with the current user |
| `POST /auth/logout` | Signed in | 204 and immediate revocation of that session |
| `GET /programs` | Public | 200 with the active catalog |
| `GET /programs/:id` | Public | 200 with one active program |
| `POST /programs` | School | Program body. 201 with the new listing |
| `PUT /programs/:id` | Owning school | Full program body. 200 with updated listing |
| `DELETE /programs/:id` | Owning school | 204 and archive listing |
| `GET /profile` | Student | 200 with own profile or JSON `null` |
| `PUT /profile` | Student | Full profile body. 200 with created or updated profile |
| `DELETE /profile` | Student | 204 and remove own profile |
| `GET /saved-programs` | Student | 200 with own saved active listings as `{programId, dateSaved, note}` records |
| `GET /saved-programs/:id` | Student | 200 with own saved item for the program UUID |
| `PUT /saved-programs/:id` | Student | 201 on initial save, 204 if already saved |
| `PATCH /saved-programs/:id` | Student | `{note}` up to 500 characters. 200 with updated item |
| `DELETE /saved-programs/:id` | Student | 204 and remove own save |
| `GET /inquiries` | Signed in | 200 with own sent items or items addressed to own listings |
| `GET /inquiries/:id` | Parties to inquiry | 200 with the inquiry |
| `POST /inquiries` | Student | `programId, topic, subject, message`. 201 with created inquiry |
| `PUT /inquiries/:id` | Sending student | `topic, subject, message`. 200 with updated unanswered inquiry |
| `PATCH /inquiries/:id/reply` | Owning school | `{reply}`, 10–2000 characters. 204 and answer the inquiry |
| `DELETE /inquiries/:id` | Sending student | 204 and archive the inquiry |
| `GET /matches` | Student | 200 with ranked `{program, score, breakdown, reasons, gaps, closed}` entries or an empty list without a profile |

A program body contains `title, field, degreeType, country, city, tuition, minGpa, languageReq, deadline, durationMonths, tags, description`. Tuition is yearly USD. GPA uses a 4.0 scale, deadline is `YYYY-MM-DD` in UTC, and `languageReq` is `null` or an object with numeric `ielts` and `toefl` thresholds. A profile body contains `major, gpa, ielts, toefl, interests, preferredCountries, budget`. Optional test scores and budget may be JSON `null`. Inquiry topics match the choices in the contact form.

Errors use `{error: "…"}`. Statuses include 400 for invalid input, 401 for invalid credentials or sessions, 403 for disallowed roles or origins, 404 for absent or inaccessible items, 409 for duplicate email, 413 for oversized bodies, 500 for unexpected failures, and 503 when the migration version is missing. JWTs expire after one hour. The React client stores the bearer token in tab session storage and restores the user through `/auth/me`.

## Token expiry and logout

- **Login** (`POST /auth/login` or `/auth/register`) returns a signed JWT that is valid for **one hour**. Each token also gets a row in `gradbridge.sessions` with the same expiry.
- **Every protected request** verifies the token's signature, issuer, audience and expiry, and then checks that its session row still exists. A missing, malformed or expired token gets **401** `Sign in to continue.` A valid token whose session was removed (logout) gets **401** `Session has expired or been revoked.`
- **Logout** (`POST /auth/logout`) deletes that session row and returns **204**. The token stops working immediately, even though it has not expired. Other sessions of the same user are not affected.
- **The React client** keeps the token in tab session storage, so closing the tab also signs the user out. After an expired or revoked session the user must log in again. There is no refresh token.

## Weighted matching

The server ranks active listings using the stored student profile. The what-if simulator calls the same function in the browser with adjusted values. Scores are totals out of 100. Equal scores retain catalog order. The student can filter elapsed deadlines on the matches page.

| Criterion | Points | Rule |
| --- | --- | --- |
| Field | 35 | Exact major gets 35. Any shared interest tag gets 21 when the major differs. Otherwise 0. |
| GPA | 25 | At or above the minimum gets 25. Up to 0.20 below gets 13. Lower or missing gets 0. |
| English | 15 | Either test meeting its threshold, or a test waiver, gets 15. Otherwise 0. |
| Location | 10 | Preferred country or no country preferences gets 10. Otherwise 0. |
| Budget | 10 | Tuition within budget or no positive budget gets 10. Up to 20% over budget gets 5. Otherwise 0. |
| Deadline | 5 | At least 30 UTC calendar days gets 5. From 0 to 29 days gets 2. Elapsed or invalid gets 0. |

Scores of 80 and above are strong fits. Scores of 55–79 are possible fits. Lower scores are weak fits. Explanations come from criteria and are intended to help students compare listings.

## Test evidence

`Backend/test/matching.test.cjs` checks perfect fit, interest overlap, score thresholds, missing values, TOEFL fallback, budget and deadline boundaries, stable ordering, and immutable what-if inputs. `Backend/test/validation.test.cjs` checks input normalization and invalid payloads. `Backend/integration/api.cjs` exercises real HTTP requests and PostgreSQL, including schema reruns, bcrypt storage, JWT revocation, role and ownership checks, CRUD, and ranking a persisted profile.

## Student decision tools

All routes below require a student session. The API reads the profile for the authenticated student.

| Method and path | Request | Result |
| --- | --- | --- |
| `POST /api/matches/simulate` | Optional `gpa`, `ielts`, and `budget` overrides. IELTS and budget accept explicit nulls. | Ranked compatibility before and after, plus readiness changes. No profile writes. |
| `GET /api/programs/compare?ids=...` | Two or three distinct, comma-separated program IDs | Requested active programs in selection order, compatibility breakdowns, and criterion weights |
| `POST /api/advisor/chat` | `message` of up to 500 characters and optional `programIds` with up to three IDs | A rule-based answer and linked facts from the catalog and matching service |
| `GET /api/tracker/overview` | None | Active saved programs with deadlines, task suggestions, urgency, and checklists |
| `POST /api/tracker/programs/:id/tasks` | `title` of 1–120 characters | New task for a saved program |
| `PATCH /api/tracker/tasks/:id` | `title`, boolean `completed`, or both | Updated task |
| `DELETE /api/tracker/tasks/:id` | None | Removes an owned task |

Apply migration 003 with `npm --prefix Backend run migrate` before starting the updated API. The tracker uses UTC calendar dates and marks incomplete checklists closing in zero to seven days as urgent. Unsaving a program hides its checklist, which reappears if the student saves it again.

## Campus photos

A school account can upload one campus photo from the School dashboard. All its active program listings use it.

- `PUT /api/schools/me/photo` accepts a JPEG, PNG or WebP binary body up to 2 MB and requires a school session.
- `DELETE /api/schools/me/photo` removes the signed-in school's photo.
- `GET /api/schools/:id/photo` returns the public campus image, or 404 if one is unavailable.

Run `npm --prefix Backend run migrate` to apply migration 004 before starting the updated API. The bundled [sample campus photo](https://images.unsplash.com/photo-1562774053-701939374585) is from [Unsplash](https://unsplash.com/license).

The six universities in the example catalog have bundled sample campus images, including both frontend and database variants of the Northbridge name. Other schools show the default sample unless they have an uploaded photo.

| Example university | Sample image source |
| --- | --- |
| Northbridge University | [Unsplash image](https://images.unsplash.com/photo-1562774053-701939374585) |
| Technische Hochschule Rhein | [Modern university exterior on Pexels](https://www.pexels.com/photo/modern-university-campus-building-exterior-29913722/) |
| Delta University of Applied Sciences | [Clock tower building on Pexels](https://www.pexels.com/photo/red-building-with-clock-tower-207692/) |
| Lakeshore University | [University building on Pexels](https://www.pexels.com/photo/historic-university-building-with-green-lawn-31448699/) |
| Nile Graduate School | [University courtyard on Unsplash](https://unsplash.com/photos/a-large-building-with-a-courtyard-SK-zWTYLtAw) |
| Politecnico del Lago | [University library on Unsplash](https://unsplash.com/photos/building-interior-with-chandeliers-and-desks-onOdABjwC0M) |

The sample photos are used under the [Pexels license](https://www.pexels.com/license/) and the [Unsplash license](https://unsplash.com/license/).

## Official university catalog

Apply migration 005 to populate four externally sourced listings. Their public program responses contain `catalog` metadata with the official URL, intake, source check date, and admissions or tuition notes. These records can be saved, compared and evaluated through the existing academic tools. GradBridge directs applicants to the official site for applications and inquiries.

### Campus photo credits

- University of Washington. [Suzzallo Library by Zheng Zhou](https://commons.wikimedia.org/wiki/File:Suzzallo_Library.jpeg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- University College London. [UCL Main Building by LordHarris](https://commons.wikimedia.org/wiki/File:UCL_Main_Building,_Feb_2007.JPG), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- University of Sydney. [University courtyard photo](https://unsplash.com/photos/a-large-building-with-a-courtyard-SK-zWTYLtAw), [Unsplash license](https://unsplash.com/license).
- University of Toronto. [University College by mutovkin](https://commons.wikimedia.org/wiki/File:University_College,_University_of_Toronto_(2001)_(50945586326).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

The Wikimedia images were resized and converted to WebP under their listed licenses. GradBridge may crop the display to fit cards.
