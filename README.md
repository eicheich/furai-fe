# Furai

Furai is a Next.js study companion. Camera frames and MediaPipe posture inference stay in the browser. Supabase Auth manages accounts; server routes save profiles, preferences, calibration summaries, and study sessions to Supabase Postgres with row-level security (RLS).

## Local setup

1. Use Node.js 20.9 or newer. Run `npm ci`.
2. Create a Supabase project. Run [20261218_initial.sql](supabase/migrations/20261218_initial.sql) in its SQL Editor. This creates the tables, RLS policies, profile trigger, stats view, and reset function.
3. Copy `.env.example` to `.env.local`. Fill in the project URL and **publishable** key from Supabase Project Settings. Never use a secret or `service_role` key in this app. `.env.local` is ignored by Git.
4. In Supabase Authentication URL Configuration, set the Site URL to `http://localhost:3000` for local development. Add the deployed origin as a redirect URL later. In Authentication > Emails > Confirm signup, change the confirmation link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`.
5. Run `npm run dev`. Register, confirm the email, log in, then start the camera. Furai calibrates for five seconds if there is no saved baseline, then starts focus automatically.

## Journal and password setup

Run [20261219_journal.sql](supabase/migrations/20261219_journal.sql) after the initial migration in Supabase SQL Editor. Existing session rows and owner policies are retained. Before this update only timing and posture metrics can be saved.

In Supabase Auth, allow the local and deployed callback URL ending in /auth/callback?reset=1 for the standard recovery email. For cross-browser recovery, set the Reset password email link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` with Site URL set to the app origin. Verify both a valid and an expired link.

## Study flow

- The default UI language is English. The EN/ID selector persists the choice on the device; visible UI copy comes from the i18next catalogs in `src/i18n.js`.
- Focus and rest default to 25 and 5 minutes. Choose 1–240 minutes per interval. Returning from an absence resumes the interrupted interval immediately. A scheduled rest runs to completion. The optional daily goal counts focused time across sessions, including partial intervals, on the local date they end. Durations and goal are remembered on this device. A refresh can recover unfinished focus in the same tab for 24 hours. On failed sync, a session summary (including topic) remains in browser storage for retry under the same account. Reset study data clears pending summaries on this device.
- A personalized baseline, landmark visibility checks, smoothing, and delayed alerts reduce false posture reminders. The posture signal is a comfort cue, not a medical assessment.
- `npm test` covers detector and timer transitions plus translation catalog coverage. `npm run build` checks the production bundle. See [UX review](docs/ux-review.md) for the visual and flow checks.

The old Neon credential was previously committed to GitHub. Rotate or revoke it even though Furai no longer uses Neon. The old browser-authored account data cannot be treated as authenticated because that login never checked passwords; migrating it requires proof of ownership.

## Current boundaries

- Browser code only calls `/api/*`. The Supabase publishable key is public by design; RLS limits data access by the authenticated user.
- Supabase Auth handles passwords, email confirmation, and sessions. Live recovery email and end-to-end verification are still required before a public launch.
- MediaPipe assets are loaded from a pinned CDN version when the camera first starts, so first use needs a network connection.
- Validate detection on real webcams, lighting conditions, body types, and devices before public launch. Automated tests use synthetic landmarks and do not establish clinical accuracy.
- Run `npm run build` before deployment. Webcam access requires HTTPS outside localhost.
