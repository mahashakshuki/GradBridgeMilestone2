# Deploying GradBridge online

GradBridge runs on [Render](https://render.com) as one free web service and one free PostgreSQL database. The web service runs the Express API and serves the React app from the same address, so the whole app works from a single link such as `https://gradbridge.onrender.com`.

`render.yaml` in the repository root describes both parts. Render reads it and connects them, so there is nothing to copy between services.

## Set it up (about 5 minutes)

1. Sign up at [render.com](https://render.com) with your GitHub account, and allow Render to access `GradBridgeMilestone2`.
2. Click **New → Blueprint** and pick the `GradBridgeMilestone2` repository.
3. Render asks for **`SEED_PASSWORD`**. Enter the password the demo accounts should use: 8–72 characters with at least one letter and one digit, for example `Demo2026pass`. Use a password you don't use anywhere else, because you will share it with your instructor.
4. Click **Apply**. Render creates the database, builds the app and starts it. The first build takes a few minutes.
5. When the `gradbridge` service shows **Live**, open its address, shown at the top of the service page. If the name `gradbridge` is taken, Render adds a suffix.

On every start, the server applies any new database migrations, creates the demo accounts if they are missing, and then starts.

## Demo accounts for graders

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@demo.example` | the `SEED_PASSWORD` you entered |
| School | `school@demo.example` | the `SEED_PASSWORD` you entered |

The student account has a saved profile, so **My matches**, **What-if**, **Compare**, **Advisor** and **Tracker** work straight away. Graders can also register their own accounts.

To change the password before anyone has logged in, update `SEED_PASSWORD` under the service's **Environment** tab and delete both demo users from the database. Otherwise the accounts keep their first password.

## Limits of the free plan

- **The site sleeps after 15 minutes without visitors.** The next visit wakes it, which takes about a minute while Render shows a loading page. Open the site a minute before a demo, and tell graders to expect the wait.
- **The free database expires 30 days after it is created.** After that it can't be accessed unless it is upgraded to a paid plan (about $7 a month), and its data is deleted 14 days later. Create the Blueprint close to the grading period. One free database is allowed per Render account at a time.
- **Each push to `main` redeploys the app** automatically.

## Optional: the GitHub Pages copy

The GitHub Pages site at `https://mahashakshuki.github.io/GradBridgeMilestone2/` can use the same backend:

1. In GitHub, open **Settings → Secrets and variables → Actions → Variables** and add `VITE_API_BASE` with the Render address followed by `/api`, for example `https://gradbridge.onrender.com/api`.
2. Run **Actions → Deploy to GitHub Pages → Run workflow**.
3. Check that **Settings → Pages** uses the `gh-pages` branch and the `/ (root)` folder.

## Local development

Nothing changes locally. Without `DATABASE_URL` or `STATIC_DIR`, the backend uses the `PG*` settings in `Backend/.env`, and Vite serves the frontend as described in the README.
