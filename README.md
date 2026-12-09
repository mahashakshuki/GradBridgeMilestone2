# GradBridge · Milestone 2

CSCE450201 Design of Web-based Systems · Fall 2026

GradBridge helps undergraduate students find master's programs, compare matches, save listings, and contact schools. School accounts publish listings and reply to inquiries. The React and Bootstrap interface uses an Express REST API backed by PostgreSQL.

## Local setup on Windows

Prerequisites include Node.js 20.19+ or 22.12+, npm, and PostgreSQL 13+. The local configuration uses host `127.0.0.1`, port `5433`, database `gradbridge_db`, and user `postgres`.

Run these commands from the repository root in PowerShell.

```powershell
npm.cmd ci
npm.cmd --prefix Backend ci
Copy-Item Backend/.env.example Backend/.env
```

Edit `Backend/.env` locally. Set `PGPASSWORD` to your PostgreSQL login password and `JWT_SECRET` to a random value of at least 32 bytes. For example, run `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` locally and paste the generated value into the file. Keep the file private. If PostgreSQL reports that the database is missing, create `gradbridge_db` using pgAdmin or `createdb` before proceeding.

```powershell
npm.cmd --prefix Backend run inspect
npm.cmd --prefix Backend run migrate
npm.cmd --prefix Backend start
```

The inspection command lists table and column metadata. The migration repeats that inspection, then applies versioned SQL within a transaction using a PostgreSQL advisory lock. The API uses the dedicated `gradbridge` schema. Existing tables in other schemas remain available with their data. Importing existing records requires an explicit mapping for the local schema and password hashes. An existing `gradbridge` schema without a migration history requires review. Re-running the migration after version 1 has been recorded is safe.

In a second terminal, run `npm.cmd run dev` and open `http://localhost:5173`. Vite dev and preview proxy `/api` to `http://127.0.0.1:3001`. If you change the API port locally, update the proxy or set `VITE_API_BASE` before starting Vite and allow the frontend origin in `CORS_ORIGINS`. A deployed static frontend needs a reachable HTTPS API via a same-origin proxy or a build-time `VITE_API_BASE` such as `https://api.example.org/api`.

## Online deployment

The whole app deploys to Render as one free web service with a free PostgreSQL database, using `render.yaml`. Follow the [deployment guide](docs/DEPLOYMENT.md). Without `DATABASE_URL`, local development works as described above.

## Optional synthetic data

Set `SEED_PASSWORD` locally in `Backend/.env` to an 8–72-byte demo-only password with at least one letter and one digit. Then run `npm.cmd --prefix Backend run seed`. You can sign in as `student@demo.example` or `school@demo.example` with that value. The seed creates one student profile and two programs, and stops if either seed account is present. You can also register your own accounts from the UI.

## Verification

```powershell
npm.cmd --prefix Backend test
npm.cmd run lint
npm.cmd run build
```

For integration tests, create a dedicated PostgreSQL database named `gradbridge_test` using pgAdmin or `createdb`. The suite generates synthetic accounts, uses fresh identifiers on each run, and applies the schema automatically. It keeps fixtures in the test database between runs.

```powershell
$env:GRADBRIDGE_TEST_DB = 'gradbridge_test'
npm.cmd --prefix Backend run test:db
```

The suite uses the PostgreSQL settings in `Backend/.env` or overrides supplied in the process environment. `GRADBRIDGE_TEST_DB` selects the test database independently of `PGDATABASE`.

**API tests.** The 18 integration tests in `Backend/integration/api.cjs` act as the executable API checks. They call the real endpoints and cover registration and duplicate rejection, login, bad password, logout and token revocation, missing or wrong-role tokens (401 and 403), malformed and oversized bodies (400 and 413), ownership scoping for programs, profiles, saved programs, inquiries and tracker tasks, readiness and simulation, comparison and the advisor. Run them with `npm run test:db` in `Backend` after the setup above.

If the Docker setup is running, the same tests can run against its database without installing PostgreSQL:

```powershell
docker compose exec db psql -U gradbridge -d gradbridge_db -c "CREATE DATABASE gradbridge_test"
docker compose exec -e PGHOST=db -e PGPORT=5432 -e PGUSER=gradbridge -e PGPASSWORD=gradbridge-local-only -e GRADBRIDGE_TEST_DB=gradbridge_test app npm run test:db
```

The first command reports an error if the test database already exists, which is safe to ignore.

**Postman collection.** `docs/GradBridge.postman_collection.json` holds 19 requests in four folders: a successful student workflow, rejected invalid requests, unauthorized access, and logout with a revoked token. Each request has test assertions. Import it into Postman, set the collection variable `password` to the demo password, and run the collection. Set `baseUrl` to `https://gradbridge-eight.vercel.app/api` to run it against the live site, or leave it as `http://localhost:8080/api` for the Docker setup. To run it from a terminal with Docker running:

```powershell
docker run --rm -v "${PWD}/docs:/c:ro" postman/newman run /c/GradBridge.postman_collection.json --env-var baseUrl=http://host.docker.internal:8080/api --env-var password=Demo2026pass
```

To demonstrate the advanced feature, sign in as the synthetic student, open **My matches**, and examine the score breakdown, reasons, and gaps. Open **What-if** and lower the GPA from 3.50 to 3.00. The seeded Data Science listing loses 25 GPA points. Reset the simulation to see the original ranking. The saved profile keeps its original GPA.

The student and school accounts exercise business CRUD across programs, student profiles, saved programs, and inquiries. The PostgreSQL entities, auth lifecycle, endpoint contracts, and score criteria are listed in the [API and matching reference](docs/API.md). The CV panel retains the prototype's sample pre-fill behavior, with the selected file kept in the browser. Milestone 1 screenshots are in `screenshots/`.

Team members listed in the existing project documentation are Mariam El Shahawy, Maha Shakshuki, and Habiba Seif.

## Official university catalog

Migration 005 adds programs from the University of Washington, University College London, the University of Sydney, and the University of Toronto. Browse them under **Programs → Listing source → Official university sources**. Each listing links to the university’s own admissions information. The **Demo listings** filter finds the fictional example universities.

Published tuition appears in its original currency and billing basis. The annual USD budget filter and score use only listings with a comparable annual USD tuition value. A missing score, deadline, or tuition amount means the university should be consulted for that item.

Migration 006 adds the six fictional demo universities and all twelve of their example programs to PostgreSQL. Open **Programs → Listing source → Demo listings** to browse them with their bundled campus photos. The separate optional student and school demo accounts remain available through the seed command above.

## Run it with Docker (no Node or PostgreSQL install needed)

This starts the database, applies the migrations, creates the demo accounts and serves the whole app. The only requirement is [Docker Desktop](https://www.docker.com/products/docker-desktop/), running.

1. Open a terminal in the project folder.
2. Run `docker compose up --build`. The first run takes a few minutes.
3. When the log says `GradBridge API listening`, open http://localhost:8080.
4. Stop it with `Ctrl+C`. Start it again later with `docker compose up`. Data is kept between runs.

To remove the data and start clean, run `docker compose down -v`.

**Demo accounts**

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@demo.example` | `Demo2026pass` |
| School | `school@demo.example` | `Demo2026pass` |

To use a different password, set `SEED_PASSWORD` before the first start (for example `$env:SEED_PASSWORD="MyPass2026"` in PowerShell), or run `docker compose down -v` and start again. The password is used only when the accounts are first created.
