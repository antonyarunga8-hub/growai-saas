# Engineering report, 28 December 2026

Branch `feat/growai-platform`, starting from `bb9dceb`. Open as [pull request 1](https://github.com/antonyarunga8-hub/growai-saas/pull/1); not merged or deployed.

## Status

### Implemented and verified

Verified means automated tests ran against a real PostgreSQL, and the web screens were driven in a real browser on the production build, with a stand-in for the AI provider.

- Accounts: registration, email and password sign-in, recovery, single-use links, sign-out everywhere, export, deletion
- Workspaces, five roles, invitations, plan limits, API keys
- Dashboard, calendar with drag, approvals, recurring series, reminders
- Studio tools, history, marketing director, reply suggestions, with quota and daily budget (stand-in AI provider only)
- Six CRMs and the CMS modules, content versions, media library, bio and campaign pages with lead and order capture
- Analytics, objectives, forecasts tested against held-back data, reports with CSV and print
- Automations, competitor tracking with manual figures, academy, support, in-app notifications, admin console, audit log
- Job queue: publish at most once, lease recovery, retry with delay
- Migration of a copy of the original schema, with data

### Implemented but not production-configured

The code exists and is tested against simulated answers. It has never spoken to the real service.

- OpenAI, Stripe subscriptions and webhook, Resend email, S3 storage, Google sign-in
- Publishing and figures for Instagram, Facebook Pages, Threads, LinkedIn, X and Reddit; figures and comments for YouTube; follower counts for TikTok
- Docker images: both build in CI, but have not been deployed. Compose and Cloud Build files: syntax checked only

### Partially implemented

- **Phone app.** Rewritten in full: about 30 screens, 16 tests. It passes `flutter analyze` and its tests in CI. It has **not been built for Android or iOS, or run on a phone**; the platform folders still have to be generated. The requests it sends are verified by `tests/integration/mobile.test.ts`. Some tasks open the web app instead.
- **Unified inbox.** Comments only, on three platforms. No direct messages.
- **Social and trend intelligence.** Topic gaps from competitors' public YouTube titles. No trend feed, because no permitted source was available.
- **Payments for products.** Order requests are captured; payment is recorded by hand. Stripe covers GrowAI plans only.
- **Compliance.** Consent dates, export, deletion, retention, security log, and terms, privacy and cookie pages exist. No lawyer has reviewed them and no certification is claimed.

### Not implemented

- Push notifications, automatic video publishing, direct messages, custom domains (the old pricing page sold these; the claim is gone), multi-factor sign-in, languages other than English

### Blocked by external access

- Live provider checks: credentials and, for Meta, TikTok, Google and Threads, their app reviews
- Phone build: Flutter SDK, then Apple and Google Play accounts
- Deployment: hosting access and a production database
- Vercel: a connected project tries to deploy every push and fails. It failed the same way on `main` before this work. The build succeeds from a clean copy without any settings, so the cause is probably in the project's settings; its log needs the owner's sign-in

## Repaired

| Problem found | Now |
|---|---|
| Scheduled posts were never published by anything | Server-side queue and scheduler |
| `firebase.json` put compiled server code on the public site and left it without an API. No keys were found in the nine files checked, or in git history | Removed, with a container deployment instead. **The old upload is still online** |
| The phone app skipped sign-in, showed invented numbers, faked generation and could not compile | Rewritten |
| Bio links accepted `javascript:` addresses | Only http and https |
| Stripe events could be applied twice or out of order | Recorded once, checked against the subscription |
| No database migrations | Two migrations with an upgrade path |
| Analytics looked at the latest ten rows | Counted over the whole period |
| Next.js 14 had critical advisories | Next.js 16 |
| CI had no lint or type check | Added, plus browser, image and phone jobs |

## Database

11 models became 61. `0_init` records the original schema. `20261227000000_platform` adds the rest, gives every user a workspace, and copies earlier captions, ideas, plans and replies into history. The original tables stay.

## API

55 route files under `/api/v1`, plus Stripe webhook, cron, health and sign-in. Groups: `auth`, `me`, `workspaces`, `members`, `invitations`, `api-keys`, `schema`, `r/[resource]`, `segments`, `content`, `ai/[tool]`, `generations`, `posts`, `social`, `inbox`, `analytics`, `director`, `reports`, `bio`, `public`, `media`, `workflows`, `workflow-runs`, `competitors`, `academy`, `support`, `notifications`, `agency`, `billing`, `admin`.

## Web routes

Public: `/`, `/pricing`, `/login`, `/register`, `/forgot`, `/reset`, `/verify`, `/invite`, `/onboarding`, `/terms`, `/privacy`, `/cookies`, `/u/[username]`, `/c/[slug]`, `/go/[code]`, `/m/[key]`.

Under `/dashboard`: home, `calendar`, `inbox`, `studio`, `studio/[tool]`, `studio/history`, `cms/[module]`, `crm/[module]`, `media`, `bio`, `analytics`, `director`, `reports`, `reports/[id]`, `competitors`, `automations`, `social`, `academy`, `notifications`, `support`, `settings/[tab]`, `admin/[tab]`. Old addresses redirect.

## Phone screens

Sign in, register and reset; home; calendar, post, post editor; studio, tool, history; inbox, conversation; CRM and CMS modules, record, record form; analytics, add numbers; director; reports, report; competitors; media; bio; automations; social accounts; academy, lesson; notifications; support; settings, brand, team.

## Tests

| Check | Result |
|---|---|
| Unit and integration (Vitest, real PostgreSQL) | 83 passed |
| Browser (Playwright, Edge, production build) | 9 passed, including every screen on desktop and at 375 px |
| Types, lint, production build | Clean |
| Flutter analyze and 16 tests (CI) | Passed |
| Docker image builds (CI) | Both built |
| The web checks above, repeated on Linux with Chromium (CI) | Passed |
| Android and iOS builds, running on a phone | **Not run** |
| Load, penetration, screen reader | **Not run** |

`npm audit` for production dependencies: 4 high, all in the Prisma command-line tool's configuration loader, which handles no web requests. The fix needs a major Prisma upgrade. Two critical ones are in the test runner only.

## Security

Every route declares its role and is checked against membership; records of another workspace answer "not found", tested for every type. Social tokens are encrypted with AES-256-GCM and never leave the server. Passwords use scrypt. Phone refresh tokens work once, and reuse ends the session. Uploads are identified by content. Rate limits hold across servers. Security headers and a content policy are set; the policy still allows inline scripts, which Next.js needs without per-request rendering.

## What the owner needs to do

1. Take the old Firebase upload offline or replace it.
2. Install the Flutter SDK, generate the platform folders and try the app on a phone.
   Also fix or disconnect the Vercel project: it deploys `main` automatically, and has no worker for scheduled posts.
3. Choose hosting and create the database and bucket. Back up any existing production database before migrating it.
4. Create secrets and provider accounts, following `DEPLOYMENT.md`, and check each with a test account.
5. Start the Meta, Google and TikTok reviews early: they take the longest and need a live privacy page.
6. Have the legal pages reviewed, and confirm that support@growai.app and privacy@growai.app are yours and receive mail.
7. Set your git name and email. None was configured here, so these commits use the identity from the repository's history.
