# Deploying GradBridge online

## Live deployment

| | |
| --- | --- |
| Site | **https://gradbridge-eight.vercel.app** |
| API health check | https://gradbridge-eight.vercel.app/api/health returns `{"status":"ok"}` |
| Vercel project | `gradbridge` in the `AUC` team (`https://vercel.com/auc5/gradbridge`) |
| Database | Neon PostgreSQL `gradbridge-db` (free plan, Washington, D.C. region), connected through Vercel Storage |

GradBridge runs on two free services, and neither needs a credit card:

| Part | Service |
| --- | --- |
| React app and Express API | [Vercel](https://vercel.com). The API runs as a serverless function (`api/index.js`) using the same Express app as `Backend/`. |
| PostgreSQL database | [Neon](https://neon.tech), added through Vercel's Neon integration |

The whole app works from one address at any time. The first request after a quiet period takes a few seconds while the function and database start.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@demo.example` | the `SEED_PASSWORD` set in Vercel; the team shares it with the instructor separately |
| School | `school@demo.example` | same |

The student account has a saved profile, so **My matches**, **What-if**, **Compare**, **Advisor** and **Tracker** work straight away. Anyone can also register a new student or school account on the site.

## Viewing the database tables

1. Open the Vercel project, then the **Storage** tab, and click **gradbridge-db**.
2. Click **Open in Neon**. Vercel signs you in to Neon.
3. In Neon, open **Tables** and **change the schema from `public` to `gradbridge`**. All application tables are in the `gradbridge` schema.

| Table | Contents |
| --- | --- |
| `users` | Student and school accounts. Passwords are stored only as bcrypt hashes. |
| `sessions` | Active logins, so logging out revokes the token |
| `student_profiles` | GPA, IELTS, budget, major and preferences |
| `programs` | Catalog and school program listings |
| `saved_programs` | Programs each student has saved |
| `inquiries` | Student questions to schools and the replies |
| `readiness_results` | Saved Admission Readiness evaluations |
| `application_tasks` | Application Tracker checklist items |
| `schema_migrations` | Migrations applied so far (1–6) |

**SQL Editor** in Neon runs queries directly, for example:

```sql
SELECT name, email, role, school_name FROM gradbridge.users;
SELECT details->>'title' AS title, details->>'country' AS country FROM gradbridge.programs;
```

The table definitions are in `Backend/migrations/001-initial.sql` to `006-*.sql`.

## How a deployment works

`vercel.json` controls the build:

1. Installs the frontend and backend packages.
2. Builds the React app into `dist/`.
3. Runs `Backend/migrate.js` against `DATABASE_URL`, which applies any new migrations.
4. Runs `Backend/seed.js --if-missing`, which creates the demo accounts if they don't exist.
5. Publishes `dist/`. Requests to `/api/*` go to the `api/index.js` function, and all other paths go to the React app.

Every push to `main` redeploys the site automatically.

### Environment variables (Vercel → Settings → Environment Variables)

| Name | Source |
| --- | --- |
| `DATABASE_URL` (and other `PG*`/`POSTGRES_*` values) | Added automatically by the Neon integration |
| `JWT_SECRET` | Random value of at least 32 characters, set by the team |
| `SEED_PASSWORD` | Demo account password: 8–72 characters with a letter and a digit |
| `CORS_ORIGINS` | `https://mahashakshuki.github.io`, so the GitHub Pages copy can call the API. Comma-separated; the Vercel addresses are allowed automatically. |

## Setting it up from scratch

1. Sign in to [vercel.com](https://vercel.com) with GitHub, and make sure the Vercel GitHub app can access this repository.
2. **Add New → Project**, import `mahashakshuki/GradBridgeMilestone2`, and choose the **Other** preset. `vercel.json` provides the build settings.
3. In the project, open **Storage → Create Database → Neon**, choose the **Free** plan, and connect it to the project. This adds `DATABASE_URL`.
4. Add `JWT_SECRET` and `SEED_PASSWORD` under **Settings → Environment Variables**.
5. **Deployments → Create Deployment → `main`**.

## GitHub Pages copy

https://mahashakshuki.github.io/GradBridgeMilestone2/ serves the same React app from GitHub Pages and calls the API on the Vercel deployment, so logins and data are shared with the Vercel site. Two settings connect them:

- The Pages workflow (`.github/workflows/deploy.yml`) builds with `VITE_API_BASE=https://gradbridge-eight.vercel.app/api`.
- Vercel's `CORS_ORIGINS` environment variable allows `https://mahashakshuki.github.io`.

GitHub Pages must publish the `gh-pages` branch from `/ (root)` (**Settings → Pages**).

## Free plan limits

- Neon's free plan includes 1 GB of storage per project and suspends the database when idle. It resumes on the next query.
- Vercel's Hobby plan is for non-commercial projects.

## Local development

Nothing changes locally. Without `DATABASE_URL`, the backend uses the `PG*` settings in `Backend/.env`.

## Alternative: Render

`render.yaml` runs the app as one Render web service with a Render PostgreSQL database (**New → Blueprint**). Render may ask for a credit card, and its free database expires 30 days after creation.
