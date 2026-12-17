# Job Assistant

AI job application assistant: upload a resume, set preferences, and the app finds matching jobs, scores them with Claude, tailors a resume and cover letter per job, and applies only after you approve the batch.

Stack: Next.js 16 (App Router) · TypeScript · PostgreSQL + Drizzle ORM · Better Auth · Inngest (background jobs) · Claude API · S3-compatible storage (Cloudflare R2 / MinIO) · Resend (email) · Upstash Redis (rate limits) · Tailwind CSS v4.

The full requirements and design are in the SRS doc.

## 1. Run locally

Requirements: Node 22+, Docker.

```bash
cp .env.example .env            # fill in the values (see section 3)
docker compose up -d            # Postgres, MinIO (creates the "resumes" bucket), Inngest dev server
npm install
npm run db:migrate              # create tables
npm run db:seed                 # super admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD) + 5 starter portals
npm run dev                     # http://localhost:3000
```

Inngest dev UI: http://localhost:8288 (shows every background run). MinIO console: http://localhost:9001 (minioadmin / minioadmin).

Without `RESEND_API_KEY`, verification and reset emails are printed to the terminal.

## 2. Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI (`.github/workflows/ci.yml`) runs all of these plus migrations against a real Postgres on every push and PR.

## 3. Free-tier accounts for production

| Service | Used for | Free tier |
| --- | --- | --- |
| Vercel | Hosting | Hobby |
| Neon or Supabase | Postgres | Free project |
| Cloudflare R2 | Resume files | 10 GB |
| Inngest Cloud | Background jobs, cron | 50k runs/month |
| Resend | Emails | 3k/month |
| Upstash Redis | Rate limiting | 10k commands/day |
| Anthropic | Claude API | Pay as you go (the only paid item) |
| Google Cloud | Google sign-in (optional) | Free |
| Adzuna | Extra job source (optional) | Free key |

Every variable is documented in `.env.example`. Generate secrets with:

```bash
openssl rand -base64 32   # BETTER_AUTH_SECRET
openssl rand -base64 32   # ENCRYPTION_KEY (must decode to 32 bytes)
```

## 4. Deploy to Vercel

1. Push the repo to GitHub and import it in Vercel (framework is detected as Next.js).
2. Add every variable from `.env.example` under Project Settings → Environment Variables. Set `APP_URL` and `BETTER_AUTH_URL` to your production URL. Use the pooled connection string for `DATABASE_URL`.
3. Set the Build Command to `npm run vercel-build` (runs migrations, then `next build`).
4. Install the Inngest Vercel integration (or add `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` by hand) and sync `https://<your-domain>/api/inngest`.
5. Deploy, then run `npm run db:seed` once from your machine with the production `DATABASE_URL` to create the admin account.
6. For Google sign-in, add `https://<your-domain>/api/auth/callback/google` as an authorized redirect URI.

## 5. Deploy anywhere with Docker (Render, Railway, Fly.io, a VPS)

```bash
docker build -t job-assistant .
docker build --target migrate -t job-assistant-migrate .
docker run --rm --env-file .env job-assistant-migrate     # release step: apply migrations
docker run -d -p 3000:3000 --env-file .env job-assistant  # health check: /api/health
```

Point Inngest Cloud at `https://<your-domain>/api/inngest`.

## 6. How it fits together

- `src/app` pages and API routes; `src/server` server actions (all input validated with Zod, every action checks the session).
- `src/inngest/functions.ts` background work: resume parsing, job discovery and matching, preparing and submitting applications, portal sync every 6 hours.
- `src/lib/ai` Claude calls with structured (Zod) output, plus the fact guard that removes any skill or employer the AI invents.
- `src/lib/jobs/connectors` Greenhouse, Lever, Ashby, Remotive and Adzuna job sources.
- `src/lib/applications` the status machine. An application is only marked Submitted with proof; anything else goes to "Action required" for you to finish.
- `/admin` users, portals, automation runs, global settings (thresholds, limits, AI model, kill switches) and the audit log.

## 7. Known limits

- Tier A (API) submission and tier B (browser automation) are behind the connector interface; out of the box every portal uses tier C (assisted): the app prepares the tailored resume and cover letter and links you to the posting, then you confirm. This avoids breaking portal terms of service.
- Vercel function bodies are limited to 4.5 MB, so resume uploads default to a 4 MB cap. Keep `maxResumeSizeMb` at 4 or below on Vercel.
