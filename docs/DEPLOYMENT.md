# Deploying GradBridge online

GradBridge runs on two free services, and neither needs a credit card:

| Part | Service |
| --- | --- |
| React app and Express API | [Vercel](https://vercel.com). The API runs as a serverless function (`api/index.js`) using the same Express app as `Backend/`. |
| PostgreSQL database | [Neon](https://neon.tech) |

The whole app works from one address, such as `https://gradbridge.vercel.app`, at any time. The first request after a quiet period takes a few seconds while the function starts.

## 1. Create the database on Neon

1. Sign up at [neon.tech](https://neon.tech) with GitHub.
2. Create a project named `gradbridge` in the **AWS Europe Central (Frankfurt)** region.
3. Click **Connect** and copy the connection string, with **Connection pooling** on. It looks like `postgresql://…-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`. Keep it private.

## 2. Deploy on Vercel

1. Sign up at [vercel.com](https://vercel.com) with GitHub (Hobby plan).
2. Click **Add New → Project** and import `mahashakshuki/GradBridgeMilestone2`. Vercel reads the build settings from `vercel.json`.
3. Under **Environment Variables**, add:

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | the Neon connection string |
   | `JWT_SECRET` | a random value of at least 32 characters |
   | `SEED_PASSWORD` | the demo accounts' password: 8–72 characters with a letter and a digit |

4. Click **Deploy**.

Each build creates any missing tables and the demo accounts, then publishes the app. Every push to `main` redeploys it.

## Demo accounts for graders

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@demo.example` | `SEED_PASSWORD` |
| School | `school@demo.example` | `SEED_PASSWORD` |

The student account has a saved profile, so **My matches**, **What-if**, **Compare**, **Advisor** and **Tracker** work straight away. Graders can also register their own accounts.

## Notes

- **Allowed origins.** The API accepts requests from the Vercel deployment's own addresses. To allow another site, such as the GitHub Pages copy, set `CORS_ORIGINS` to a comma-separated list, for example `https://mahashakshuki.github.io`.
- **Free plan limits.** Neon's free plan includes 0.5 GB of storage and suspends the database when idle, then resumes it on the next query. Vercel's Hobby plan is for non-commercial projects.
- **Local development is unchanged.** Without `DATABASE_URL`, the backend uses the `PG*` settings in `Backend/.env`.

## Alternative: Render

`render.yaml` runs the app as one Render web service with a Render PostgreSQL database (**New → Blueprint**). Render may ask for a credit card, and its free database expires 30 days after creation.
