# GrowAI

[![CI](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml)

A workspace for creators and small teams: plan and write content, publish it where platforms allow, learn from measured results, and turn attention into leads, partnerships and orders. A web app and a phone app share one API.

GrowAI does not promise followers or viral posts. Figures come from connected accounts or from what you type in, and missing data is shown as missing.

## What is in it

| Area | What it does |
|---|---|
| Studio | Writing, planning, video and editing tools that use your brand voice and knowledge documents |
| Calendar | Scheduling, approvals, recurring series, automatic publishing or reminders |
| Marketing director | Weekly and monthly plans built from your own results, with the evidence kept beside each plan |
| Analytics and reports | Followers, reach, engagement, funnel, revenue, objectives, tested forecasts, CSV and print |
| Inbox | Comments from Facebook Pages, Instagram and YouTube, answered one at a time |
| CRM | Audience, partnerships, campaigns, community, sales and agency, over one shared set of contacts |
| CMS | Content versions and review, campaign pages, knowledge, templates, media library, bio page |
| Automations | Triggers, conditions and actions that run on the server, with approval and run history |
| Competitors and academy | Public figures, topic gaps, short lessons |
| Admin console | Users, health, jobs, feature switches, support, audit log |

What each social platform permits differs a lot: see [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Run it locally

Needs Node.js 22 or newer. PostgreSQL is included as a development dependency.

```bash
npm ci
cp .env.example .env        # fill in NEXTAUTH_SECRET and ENCRYPTION_KEY
npm run dev:db              # terminal 1: PostgreSQL, with migrations applied
npm run dev                 # terminal 2: http://localhost:3000
npm run worker              # terminal 3: publishing, reminders, syncs, email
```

Without a worker nothing scheduled happens. Make yourself an administrator with `npm run admin:grant -- you@example.com`.

## Check it

```bash
npm run typecheck && npm run lint
npm test                              # unit and integration tests on a disposable PostgreSQL
npm run build && npm run test:e2e     # browser tests against the production build
```

No test contacts a real provider. The phone app has its own tests: see [growai_app/README.md](growai_app/README.md).

## How it fits together

```
Browser ─┐                       ┌─ PostgreSQL (data, job queue, rate limits)
         ├─ Next.js  /api/v1/* ──┤
Phone ───┘                       └─ Worker ── social platforms, AI, email
```

- `src/lib/http.ts` wraps every route with sign-in, workspace membership, role check, validation and rate limits. A route cannot be written without choosing them.
- `src/lib/resources/definitions.ts` describes each CRM and CMS record once. Validation, API, web screens and phone screens are drawn from it.
- `src/lib/ai/gateway.ts` is the only way to call the AI provider: quota, budget, moderation, structured output and cost log.
- `src/lib/jobs/` is a queue in PostgreSQL. Publishing is attempted at most once; when the outcome is unknown a person is asked to check, because a duplicate post is worse than a late one.
- `src/lib/social/` holds the capability table and one adapter per platform.

More: [pre-launch audit](docs/PRE_LAUNCH_AUDIT.md), [deployment](DEPLOYMENT.md), [operations](docs/OPERATIONS.md), [integrations](docs/INTEGRATIONS.md), [engineering report](docs/ENGINEERING_REPORT.md).
