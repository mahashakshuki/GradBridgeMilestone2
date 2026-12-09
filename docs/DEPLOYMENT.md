# Deploying GradBridge online

The live site has three parts:

| Part | Where it runs | Cost |
| --- | --- | --- |
| React frontend | GitHub Pages, `https://mahashakshuki.github.io/GradBridgeMilestone2/` | Free |
| Express API (`Backend/`) | Render web service | Free |
| PostgreSQL database | Neon | Free |

Setup takes about 15 minutes. Do the steps in order, because each one needs an address from the step before.

## 1. Create the database on Neon

1. Sign up at [neon.tech](https://neon.tech). Signing in with GitHub works.
2. Create a project named `gradbridge` with PostgreSQL 17. Pick the region closest to Render's Frankfurt region, for example **AWS Europe Central (Frankfurt)**.
3. On the project dashboard, click **Connect**. Turn **Connection pooling** off and copy the connection string. It looks like this:

   ```
   postgresql://neondb_owner:••••@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

   Keep it private. It contains the database password.

You don't need to create any tables. The API runs the migrations itself when it starts.

## 2. Deploy the API on Render

1. Sign up at [render.com](https://render.com) with your GitHub account, and allow Render to access `GradBridgeMilestone2`.
2. Click **New → Blueprint** and pick the `GradBridgeMilestone2` repository. Render reads `render.yaml` from the repository.
3. When it asks for `DATABASE_URL`, paste the Neon connection string from step 1. `JWT_SECRET` is generated automatically.
4. Click **Apply** and wait for the first deploy. The log should end with `GradBridge API listening on http://0.0.0.0:10000`.
5. Copy the service address shown at the top, for example `https://gradbridge-api.onrender.com`. If that name is taken, Render adds a suffix.
6. Open `<service address>/api/health` in a browser. It should show `{"status":"ok"}`.

## 3. Point the frontend at the API

1. In GitHub, open **Settings → Secrets and variables → Actions → Variables → New repository variable**.
2. Name it `VITE_API_BASE`. Set the value to the Render address followed by `/api`, for example `https://gradbridge-api.onrender.com/api`.
3. Open the **Actions** tab, choose **Deploy to GitHub Pages**, and click **Run workflow** on `main`.
4. Check that **Settings → Pages** uses **Deploy from a branch**, branch `gh-pages`, folder `/ (root)`.

After the workflow finishes, open the site and register a student or school account to check it works.

## Optional: demo accounts

The seeded `student@demo.example` and `school@demo.example` accounts can be added from your own computer:

1. In `Backend/.env`, add `DATABASE_URL=` with the Neon connection string and set `SEED_PASSWORD` to a demo password (8–72 characters, with a letter and a digit).
2. Run `npm --prefix Backend run seed`.
3. Remove `DATABASE_URL` from `Backend/.env` afterwards if you want local runs to use your local PostgreSQL again.

## Things to know

- **The free Render service sleeps after 15 minutes without traffic.** The first request after that takes up to a minute while it wakes. Open `/api/health` a minute before a demo.
- **Each push to `main` redeploys both parts.** Render redeploys the API, and the GitHub workflow rebuilds the site.
- **New migrations apply automatically.** The start command runs `node migrate.js` before starting the API.
- **Allowed origins.** `CORS_ORIGINS` in `render.yaml` allows only `https://mahashakshuki.github.io`. If the site moves to another address, add it there, separated by a comma.
- **Local development is unchanged.** Without `DATABASE_URL`, the backend still uses the `PG*` settings for your local PostgreSQL.
