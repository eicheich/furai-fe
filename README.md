# Furai

Furai is a Next.js study companion. The camera and MediaPipe posture inference run in the browser; account, preferences, calibration summaries, and study session summaries use server routes backed by Neon Postgres.

## Local setup

1. Use Node.js 20.9 or newer. Run `npm ci`.
2. Rotate the old Neon credential that was previously committed in `.env` and `src/utils/db.js`. Do not reuse it. Review database activity before using the database for production.
3. Copy `.env.example` to `.env.local` and set a **new** server-only `DATABASE_URL`.
4. Run `npm run db:migrate`, then `npm run dev`.

The new `furai_*` tables are separate from the old browser-authored tables. Old accounts cannot be treated as authenticated because the previous login never checked passwords. Existing data needs an explicit, verified migration before being linked to new accounts.

## Current boundaries

- Browser code only calls `/api/*`; database credentials belong in server environment variables.
- Authentication uses a server-side password hash and an opaque, HttpOnly session cookie. Email verification, password recovery, login rate limiting, and session/device management are still required before a public launch.
- The landing page advertises features that are not yet fully implemented. Review product claims and privacy copy before launch.
- Run `npm run build` before deployment. Webcam access requires HTTPS outside localhost.
