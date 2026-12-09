// Vercel serverless entry point. Vercel sends every /api request here (see
// vercel.json) and this runs the same Express app as Backend/index.js.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createApp } = require('../Backend/app.js');
const { createPool } = require('../Backend/config/db.js');

// Vercel sets these to the deployment's own host names (without https://).
const vercelHosts = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_URL,
].filter(Boolean).map((host) => `https://${host}`);

const extraOrigins = (process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean);

// Created once per function instance and reused across requests.
const app = createApp({
  db: createPool(),
  secret: process.env.JWT_SECRET,
  origins: [...vercelHosts, ...extraOrigins],
});

export default app;
