# Engineering report, 29 December 2026

Branch `feat/growai-platform`, starting from `bb9dceb`. Open as [pull request 1](https://github.com/antonyarunga8-hub/growai-saas/pull/1); not merged or deployed. Guides: [architecture](ARCHITECTURE.md), [API](API.md), [operations](OPERATIONS.md), [security](SECURITY.md), [phone release](../growai_app/store/RELEASE.md).

## Status

### Implemented and verified locally

Verified means automated tests ran against a real PostgreSQL, and the web screens were driven in a real browser on the production build, with a stand-in for the AI provider. Nothing is verified against a real provider or in production.

- Accounts: registration, email and password sign-in, recovery, single-use links, sign-out everywhere, export, deletion
- Two-step sign-in with an authenticator app and recovery codes
- Workspaces, five roles, invitations, plan limits, API keys
- Dashboard, calendar with drag, approvals, recurring series, reminders
- Studio tools, history, marketing director, reply suggestions, with quota and daily budget (stand-in AI provider only)
- AI marketing team: eleven roles whose proposals wait for approval (stand-in AI provider only)
- 90-day plan with pillars, channels, briefs and reviews; guided tours
- Eight CRM modules, a CRM overview and the CMS modules, content versions, media library, bio and campaign pages with lead and order capture
- Analytics, objectives, forecasts tested against held-back data, reports with CSV and print
- Automations, signed outgoing webhooks and incoming webhooks, competitor tracking with manual figures, academy, support, in-app notifications, admin console, audit log
- Job queue: publish at most once, lease recovery, retry with delay
- Migration of a copy of the original schema, with data

### Implemented but not production-configured

The code exists and is tested against simulated answers. It has never spoken to the real service.

- OpenAI, Stripe subscriptions and webhook, Resend email, S3 storage, Google sign-in
- Publishing and figures for Instagram, Facebook Pages, Threads, LinkedIn, X and Reddit; figures and comments for YouTube; follower counts for TikTok
- Docker images: both build in CI, but have not been deployed. Compose and Cloud Build files: syntax checked only

### Partially implemented

- **Phone app.** Version 2.1.0, covering most of the web app; some tasks open the web instead. It has 23 tests. CI is set up to build a signed Android release and an unsigned iOS release, and a second workflow to run the app on an emulator and a simulator. For commit e1d5166 those runs were still queued on 29 December. It has **not been run on a physical phone**: see [compatibility](../growai_app/store/COMPATIBILITY.md). The requests it sends are verified by `tests/integration/mobile.test.ts`.
- **Unified inbox.** Comments only, on three platforms. No direct messages.
- **Social and trend intelligence.** Topic gaps from competitors' public YouTube titles. No trend feed, because no permitted source was available.
- **Payments for products.** Order requests are captured; payment is recorded by hand. Stripe covers GrowAI plans only.
- **Compliance.** Consent dates, export, deletion, retention, security log, and terms, privacy and cookie pages exist. No lawyer has reviewed them and no certification is claimed.

### Not implemented

- Push notifications from the server (the phone app can make its own reminders), automatic video publishing, direct messages, custom domains (the old pricing page sold these; the claim is gone), languages other than English

### Blocked by external access

- Live provider checks: credentials and, for Meta, TikTok, Google and Threads, their app reviews
- Phone release: Apple and Google Play accounts, a signing key, a Mac for iOS and real phones
- Deployment: hosting access and a production database
- Vercel: the project's saved `NEXTAUTH_URL` is not a valid address, which stops the build. Automatic deployments are off until the host is chosen

## Repaired

| Problem found | Now |
|---|---|
| Scheduled posts were never published by anything | Server-side queue and scheduler |
| `firebase.json` put compiled server code on the public site and left it without an API. No keys were found in the nine files checked, or in git history | Removed, with a container deployment instead. **The old upload is still online** |
| The phone app skipped sign-in, showed invented numbers, faked generation and could not compile | Rewritten |
| Bio links accepted `javascript:` addresses | Only http and https |
| Stripe events could be applied twice or out of order | Recorded once, checked against the subscription |
| No database migrations | Three migrations with an upgrade path |
| Analytics looked at the latest ten rows | Counted over the whole period |
| Next.js 14 had critical advisories | Next.js 16 |
| CI had no lint or type check | Added, plus browser, image and phone jobs |

## Database

11 models became 73. `0_init` records the original schema. `20261227000000_platform` adds the rest, gives every user a workspace, and copies earlier captions, ideas, plans and replies into history. `20261229000000_marketing_team` adds the AI team, 90-day plan, tours, two-step sign-in and webhooks. The original tables stay.

## API

65 route files under `/api/v1`, plus Stripe webhook, incoming webhooks, cron, health and sign-in. [API.md](API.md) lists every endpoint. Groups: `auth`, `me`, `workspaces`, `members`, `invitations`, `api-keys`, `schema`, `r/[resource]`, `segments`, `content`, `ai/[tool]`, `generations`, `posts`, `social`, `inbox`, `analytics`, `director`, `team`, `quarters`, `briefs`, `crm`, `reports`, `bio`, `public`, `media`, `workflows`, `workflow-runs`, `webhooks`, `activity`, `competitors`, `academy`, `tutorials`, `support`, `notifications`, `agency`, `billing`, `admin`.

## Web routes

Public: `/`, `/pricing`, `/login`, `/register`, `/forgot`, `/reset`, `/verify`, `/invite`, `/onboarding`, `/terms`, `/privacy`, `/cookies`, `/docs/[slug]`, `/u/[username]`, `/c/[slug]`, `/go/[code]`, `/m/[key]`.

Under `/dashboard`: home, `calendar`, `inbox`, `studio`, `studio/[tool]`, `studio/history`, `team`, `plan`, `cms/[module]`, `crm`, `crm/[module]`, `media`, `bio`, `analytics`, `director`, `reports`, `reports/[id]`, `competitors`, `automations`, `social`, `academy`, `help`, `notifications`, `support`, `settings/[tab]`, `admin/[tab]`. Old addresses redirect.

## Phone screens

Sign in, register and reset; home; calendar, post, post editor; studio, tool, history; inbox, conversation; CRM and CMS modules, record, record form; CRM overview; analytics, add numbers; director; AI team, assignment; 90-day plan, brief; guided tours; reports, report; competitors; media; bio; automations; social accounts; academy, lesson; notifications; support; settings, brand, team, two-step sign-in, activity log.

## Tests

| Check | Result |
|---|---|
| Unit and integration (Vitest, real PostgreSQL) | 132 tests in 10 files; passed locally |
| Browser (Playwright, Edge, production build) | 14 tests; passed locally, including every screen on desktop and at 375 px |
| Types, lint, production build | Clean |
| Flutter analyze and tests (CI) | Passed on earlier commits with 17 tests. Now 23; result for e1d5166 not known |
| Docker image builds (CI) | Both built on earlier commits |
| The web checks above, repeated on Linux with Chromium (CI) | Passed on earlier commits; result for e1d5166 not known |
| Android build (CI) | Debug build passed on earlier commits; signed release build not known |
| iOS build, Android emulator, iOS simulator (CI) | Set up; result not known |
| Running on a physical phone | **Not run** |
| Load, penetration, screen reader | **Not run** |

Commit e1d5166 raised the packages with known vulnerabilities, and CI now fails when a shipped package has a high one. Its result for that commit is not known yet.

## Security

Details, known limits and what to do in an incident are in [SECURITY.md](SECURITY.md).

Every route declares its role and is checked against membership; records of another workspace answer "not found", tested for every type. Social tokens are encrypted with AES-256-GCM and never leave the server. Passwords use scrypt. Phone refresh tokens work once, and reuse ends the session. Uploads are identified by content. Rate limits hold across servers. Security headers and a content policy are set; the policy still allows inline scripts, which Next.js needs without per-request rendering.

## What the owner needs to do

1. Take the old Firebase upload offline or replace it.
2. Follow the [phone release guide](../growai_app/store/RELEASE.md), starting with its open points, and try the app on real phones.
3. Confirm the production domain, then set up Render with `DEPLOYMENT.md` section 3a. Back up any existing production database before migrating it.
4. Create secrets and provider accounts, following `DEPLOYMENT.md`, and check each with a test account.
5. Start the Meta, Google and TikTok reviews early: they take the longest and need a live privacy page.
6. Have the legal pages reviewed, and set `NEXT_PUBLIC_SUPPORT_EMAIL` to a mailbox you receive mail at. The earlier `growai.app` addresses were removed because that domain is listed for sale.
7. Set your git name and email. None was configured here, so these commits use the identity from the repository's history.
