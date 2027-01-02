<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/svg/growai-logo-dark.svg">
  <img src="assets/brand/svg/growai-logo-light.svg" alt="GrowAI" width="340">
</picture>

**Know what to post next, and why.**

A workspace for creators and small teams to plan content, publish it, look after the people it brings in, and learn from measured results. On the web, Android and iOS.

[![CI](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml)

[Capabilities](#capabilities) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Get started](#get-started) · [Status](#status) · [Documentation](#documentation)

</div>

![GrowAI home screen with example records](docs/system-snapshots/02-dashboard/home-desktop.jpg)

> **Not launched yet.** The software is built and tested, but nothing is deployed, no outside provider has been connected, and the phone apps are in no store. [Status](#status) says exactly what works and what is missing.

## Vision and objectives

Creators and small businesses run their growth across a notes app, a scheduler, a spreadsheet and an inbox. GrowAI brings that into one place and answers one question every week: what should we do next, and what is that based on?

- **Plan on purpose.** Go from a 90-day goal to weekly briefs, drafts and posts.
- **Keep people in charge.** AI proposes. A person decides, and can see what each proposal rests on.
- **Turn attention into relationships.** Leads, deals, tasks and orders live beside the content that brought them.
- **Report honestly.** Figures come from connected accounts or from what you type in. Missing data is shown as missing. GrowAI promises no followers and no viral posts.

## Capabilities

| Area | What it does |
|---|---|
| **AI marketing team** | Eleven roles, such as strategist, copywriter and analyst. Each proposes work for you to accept or decline. A studio writes captions, hooks, scripts and more |
| **Content planning** | A 90-day plan laid out as thirteen weeks of briefs, with pillars, channels, targets and reviews |
| **Calendar and publishing** | Scheduling, approval, repeating series. Publishes automatically where a network allows it; otherwise reminds you and hands over the finished post |
| **CMS** | Drafts, versions, review, templates, knowledge documents, media library, campaign pages, bio page |
| **CRM** | Contacts, companies, deals, tasks, segments, influencers, orders, import and export |
| **Campaigns** | Budget, dates, deliverables, tasks, posts, public pages and progress in one record |
| **Automations** | Triggers, conditions and steps that run on the server, with optional approval, run history and signed webhooks |
| **Inbox** | Comments from connected networks in one list, with reply suggestions |
| **Analytics and reports** | Followers, reach, engagement, funnel, revenue, objectives and forecasts that state their past error. CSV and print |
| **Administration** | Roles, clients, activity log, feature switches, failed jobs, support |

What each social network permits differs a lot: see [integrations](docs/INTEGRATIONS.md).

## Screenshots

Real screens of the running software, taken by an automated test. The records are test entries named "Example", not customers or results. **[All pictures, with notes](docs/system-snapshots/README.md)**.

| 90-day plan | AI team: proposals wait for a person |
|---|---|
| ![A month of the 90-day plan](docs/system-snapshots/04-content-calendar/plan-month-desktop.jpg) | ![An assignment with proposals to accept or decline](docs/system-snapshots/03-marketing-team/approval-desktop.jpg) |
| **CRM overview** | **Content review** |
| ![Contacts, deals and quiet leads](docs/system-snapshots/06-crm/overview-desktop.jpg) | ![Content waiting for approval](docs/system-snapshots/07-cms/review-desktop.jpg) |
| **Automations** | **Analytics** |
| ![Automations and ready-made ones](docs/system-snapshots/08-automation/list-desktop.jpg) | ![Followers and engagement from example figures](docs/system-snapshots/09-analytics/overview-desktop.jpg) |

| Android emulator | Android emulator | iPhone simulator | iPhone simulator |
|---|---|---|---|
| ![Sign-in on Android](docs/system-snapshots/10-mobile/android-sign-in.jpg) | ![Home on Android](docs/system-snapshots/10-mobile/android-dashboard.jpg) | ![CRM overview on iOS](docs/system-snapshots/10-mobile/ios-crm-overview.jpg) | ![Home on iOS, dark](docs/system-snapshots/10-mobile/ios-dashboard-dark.jpg) |

The AI text in these pictures comes from a stand-in used in tests, not from a real AI provider.

## Status

| State | What |
|---|---|
| **Implemented and verified** | Accounts, two-step sign-in, workspaces and roles, 90-day plan, calendar and approval, CRM, campaigns, CMS, analytics from typed or imported figures, reports, guided tours, administration. Run end to end by automated tests against a real database |
| **Implemented, not fully verified** | AI features (only a stand-in has answered), email, cloud file storage, automation emails, browser alerts (delivered once, to Edge), both phone apps (emulator and simulator only) |
| **In progress** | Inbox: comments on three networks, no direct messages. Competitors: notes and public YouTube figures, no trend feed. Preparing the first release: see the [pre-launch audit](docs/PRE_LAUNCH_AUDIT.md) |
| **Planned, not built** | Direct messages, push alerts to the phone apps, automatic posting to TikTok and YouTube. No dates are set |
| **Blocked by others** | Live social accounts (platform reviews), payments (Stripe account), store releases (Apple and Google accounts, signing keys, physical phones), deployment (approval of the cost) |

The [completion matrix](docs/COMPLETION_MATRIX.md) goes module by module, with the evidence.

### Known limitations

- No lawyer has read the legal pages. No outside penetration test, load test or screen reader test has been done. No certification is claimed.
- English only. The web app needs a connection.
- Direct messages are not read, and adverts are not bought.
- Workspaces are kept apart in application code, not by database row-level security.

## Architecture

```mermaid
flowchart LR
  B["Web app"] --> API["Next.js: pages and /api/v1"]
  P["Android and iOS app"] --> API
  API --> DB[("PostgreSQL: records, queue, rate limits")]
  W["Worker"] --> DB
  API --> F[("File storage")]
  W -.-> X["AI, email and social platforms, once connected"]
  API -.-> X
```

More diagrams: [system, sign-in, data, content and automation flows](docs/DIAGRAMS.md). In words: [architecture and developer guide](docs/ARCHITECTURE.md).

| Part | How it works |
|---|---|
| **Web app** | Next.js App Router, React and Tailwind CSS. Light and dark, from phone to desktop size. Can be installed from the browser |
| **Backend** | One API under `/api/v1` for web, phone and API keys. `src/lib/http.ts` wraps every route with sign-in, workspace, role, validation and rate limit |
| **Database** | PostgreSQL through Prisma, 74 models, changed only by migrations. It also holds the job queue, so there is no Redis |
| **Background work** | A worker publishes, reminds, syncs and sends. Publishing is tried at most once: a duplicate post is worse than a late one |
| **Sign-in and roles** | Password with optional two-step codes, or Google once set up. Owner, admin, editor, viewer and client roles, checked on the server |
| **AI** | One gateway with quota, daily budget, moderation, structured answers and a cost log. Needs an OpenAI key; without it AI features are off and say so |
| **Records** | Each CRM and CMS record is described once. Validation, API, web screens and phone screens are drawn from it |

### Phone apps

One Flutter app for **Android** and **iOS**, on the same API and records. It covers sign-in, home, plan, calendar, AI team, CRM, campaigns, content, media, analytics, automations and guided tours. Some work stays on the web, such as connecting accounts and building automations. CI compiles release builds for both, but neither can be published yet. See the [app guide](growai_app/README.md) and [release guide](growai_app/store/RELEASE.md).

### Security and privacy

Passwords use scrypt, and social tokens are encrypted with AES-256-GCM. Sessions can be ended at once, uploads are checked by content, and security events are logged. People can export their data and delete their account themselves. Read [SECURITY.md](docs/SECURITY.md) for details, known limits and how to report a problem.

### Technology

| Layer | Used |
|---|---|
| Web and API | Next.js 16, React 19, TypeScript, Tailwind CSS 3, Zod 4, NextAuth 4 |
| Data | PostgreSQL 17, Prisma 6 |
| Phone | Flutter, Dart |
| Tests | Vitest, Playwright, Flutter test, GitHub Actions |
| Delivery | Docker, Render blueprint |
| Optional services | OpenAI, Stripe, Resend, any S3-compatible storage, Google and social platform APIs |

### Folders

```
src/app          Pages and the API (src/app/api/v1)
src/components   Web interface
src/lib          Business rules
prisma           Database schema and migrations
growai_app       Android and iOS app (Flutter)
scripts          Worker, local database, logo files, checks
tests            Unit, integration, browser and picture tests
assets/brand     Official logo files
docs             Guides, diagrams and system pictures
```

## Get started

Needs Node.js 22 or newer. PostgreSQL comes with the development packages.

```bash
git clone https://github.com/antonyarunga8-hub/growai-saas.git && cd growai-saas
npm ci
cp .env.example .env        # fill in NEXTAUTH_SECRET and ENCRYPTION_KEY
npm run dev:db              # terminal 1: PostgreSQL, with migrations applied
npm run dev                 # terminal 2: http://localhost:3000
npm run worker              # terminal 3: publishing, reminders, syncs, email
```

Without the worker nothing scheduled happens. Make yourself an administrator with `npm run admin:grant -- you@example.com`.

### Settings

[.env.example](.env.example) explains every setting. `npm run check:env` names missing ones without showing values. Never commit `.env`.

| Group | Names | Without it |
|---|---|---|
| Required | `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `ENCRYPTION_KEY` | The app does not start properly |
| AI | `OPENAI_API_KEY`, `AI_DAILY_BUDGET_USD` | AI features are off |
| Email | `RESEND_API_KEY`, `EMAIL_FROM` | No password resets or email notices |
| Storage | `S3_BUCKET` and its keys | Files stay on one machine |
| Payments | `STRIPE_SECRET_KEY` and its prices | Everyone stays on the free plan |
| Google and social | One pair for each platform | That sign-in or network is unavailable |

### Database

`npm run dev:db` applies the migrations. To change the schema, edit `prisma/schema.prisma`, run `npx prisma migrate dev --name what_changed`, and commit the new folder. Never use `prisma db push` on a database you keep.

### Tests

```bash
npm run typecheck && npm run lint
npm test                              # unit and integration, on a disposable PostgreSQL
npm run build && npm run test:e2e     # browser tests against the production build
cd growai_app && flutter analyze && flutter test
```

No test contacts a real provider. CI runs all of this, and builds the Docker images and both phone releases.

## Deployment

[render.yaml](render.yaml) describes the web app, the worker and a private PostgreSQL on Render, in Frankfurt. **Creating it costs about $35 a month**, and it has not been created. Nothing deploys by itself. Before going live it needs:

- a private S3-compatible bucket for uploads
- keys for the services you want, entered in the host's dashboard
- for public use of social accounts, each platform's review

[DEPLOYMENT.md](DEPLOYMENT.md) has the steps, other hosts, and how to go back.

## Documentation

| For | Read |
|---|---|
| People using GrowAI | [User guide](docs/user-guide/README.md) |
| Developers | [Architecture](docs/ARCHITECTURE.md), [diagrams](docs/DIAGRAMS.md), [API](docs/API.md), [phone app](growai_app/README.md) |
| Running it | [Deployment](DEPLOYMENT.md), [operations](docs/OPERATIONS.md), [hosting choice](docs/HOSTING.md), [integrations](docs/INTEGRATIONS.md) |
| Reviewing it | [Completion matrix](docs/COMPLETION_MATRIX.md), [security](docs/SECURITY.md), [pre-launch audit](docs/PRE_LAUNCH_AUDIT.md), [engineering report](docs/ENGINEERING_REPORT.md) |
| Design | [Brand](docs/BRAND.md), [system pictures](docs/system-snapshots/README.md) |

## Contributing

1. Work on a branch and open a pull request to `main`. Merge only when CI is green.
2. Keep routes thin: rules belong in `src/lib`. Always limit queries to the workspace.
3. Add a test for what you change. Do not weaken one to make it pass.
4. Change the database only through migrations, and never commit secrets.
5. Describe what works, not what is planned. Update the [completion matrix](docs/COMPLETION_MATRIX.md) when that changes.

Report security problems privately, as [SECURITY.md](docs/SECURITY.md) explains.

## Licence

No licence has been chosen, so all rights are reserved by the owner. Ask before reusing the code, name or logo.
