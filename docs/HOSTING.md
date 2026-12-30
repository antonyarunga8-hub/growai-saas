# Hosting decision

Status: **Render chosen** on 29 December 2026. The first launch uses the free address `https://growai-app.onrender.com`, chosen on 30 December. The address is free; the hosting is not. Prices and terms were read from the providers' own pages on 29 December 2026, in US dollars, before tax. Nothing has been bought, upgraded or deployed.

**Choice: Render**, with one web service, one worker and one database. GrowAI needs a process that publishes posts on time, and Render runs it as it is, from the Dockerfile this repository already has, at a predictable price. Vercel Pro is the runner-up.

## What GrowAI needs

- A Node.js server for Next.js 16, not only static files
- Background work every minute, or a worker that is always on
- PostgreSQL that stays awake, because the background work asks it something every minute
- A private S3-compatible bucket
- Separate databases for production and for testing

## Where things stand

| | Vercel | Firebase |
|---|---|---|
| Project | `growai-saas`, connected to `antonyarunga8-hub/growai-saas` | `growai-saas-app` |
| Plan | Hobby (free) | Spark (free) |
| Addresses | `growai-saas.vercel.app`, no custom domain | `growai-saas-app.web.app` and `.firebaseapp.com`, no custom domain |
| Working release | None | Static upload of 16 November, without an API |
| Can it run GrowAI today? | No: invalid `NEXTAUTH_URL`, missing settings, and a plan that excludes commercial use | No: Spark cannot run a server |

**No domain of its own yet.** The first launch uses `https://growai-app.onrender.com`. On 30 December nothing answered there, but the name is only secured when the service is created. The project mentioned `growai.app`, but that address redirects to a domain sales page, so it does not appear to belong to GrowAI. It has been removed from the legal pages.

## Can Firebase run the whole product?

| Part | Firebase Hosting (today) | Firebase App Hosting (needs the Blaze plan) |
|---|---|---|
| Pages, API, sign-in | No. It serves files, and rewrites drop the sign-in cookie | Yes, it runs on Cloud Run |
| Next.js 16 | No | **Not officially supported.** The [support table](https://firebase.google.com/docs/app-hosting/frameworks-tooling) ends at 15.2; newer versions "might work" |
| Scheduled posts | No | Through Cloud Scheduler calling `/api/cron/tick` |
| 25 MB uploads | No | Yes: the limit is [32 MiB](https://docs.cloud.google.com/run/quotas), and larger files are sent in parts anyway |
| Database | No | Separate: Cloud SQL or another PostgreSQL |
| Separate testing | Preview channels, static only | [A second Firebase project](https://firebase.google.com/docs/app-hosting/multiple-environments) is advised |

If you want to stay with Google, use **Cloud Run directly** with this repository's Docker image. It avoids the Next.js version limit and is already described in `DEPLOYMENT.md`.

## Comparison

Monthly estimates for a small launch: one web service, background work and an always-awake database, one environment. Storage on Cloudflare R2 is free up to 10 GB. AI, email, Stripe fees and a domain are extra everywhere.

| Option | Estimate | Commercial use | Background work | Fit |
|---|---|---|---|---|
| **Render** | **about $35:** web $7, worker $7, PostgreSQL 1 GB $19 plus 5 GB of storage at $0.30. The Pro workspace adds $25 | Its [terms](https://render.com/terms) cover commercial use; the free tier is [not for production](https://render.com/docs/free) | Always-on worker | Best match. Docker, Frankfurt region |
| **Vercel Pro + Neon** | **about $40:** [Pro $20](https://vercel.com/pricing) with $20 of usage included, Neon about $19 | Pro yes, [Hobby no](https://vercel.com/legal/terms) | Cron every minute; may skip a run | Good for the web app. Each extra developer adds $20 |
| **Cloud Run + Cloud SQL** | **about $28 to $35:** small PostgreSQL about $27, the rest largely within free allowances | No restriction found | Cloud Scheduler | Good, with the most setup. This database size has no uptime guarantee |
| **Firebase App Hosting + Cloud SQL** | About the same as Cloud Run | No restriction found | Cloud Scheduler | Next.js 16 is not officially supported |
| **Fly.io** | about $46: web $3.69, worker $3.69, PostgreSQL Basic $38 | Paid organisations; the free plan is personal | Always-on worker | Technically suitable, more hands-on |
| **Railway** | By use, from $20 for Pro | Not stated on its pricing page | Always-on worker | Suitable; cost is harder to predict |

How sure these figures are:

- They use the smallest sizes offered (512 MB per service). GrowAI's memory use under load has not been measured, so allow for one size up.
- Neon: 0.25 compute units, always on, at $0.106 an hour, plus storage. Cloud SQL: `db-g1-small` for 730 hours, plus 10 GB.
- Cloudflare says R2 storage goes from $0.015 to $0.0185 per GB for new subscriptions from 1 January 2027.
- The terms of Railway and Fly.io need checking before buying.

## Production and preview databases

On 29 December 2026 the Vercel project gave Production and Preview the **same** `DATABASE_URL` and `DIRECT_URL`. That has not been changed. The code now protects production:

- `vercel.json` turns off automatic Vercel deployments, for previews and for `main`.
- A Vercel preview reads only `PREVIEW_DATABASE_URL`. Without it, or if it points to the production database, the build stops.

Other hosts do not set `VERCEL_ENV`, so there each environment must simply have its own `DATABASE_URL`.

## Decisions for the owner

1. ~~The host.~~ Render.
2. The production domain. `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` must both be that address.
3. A contact mailbox for the legal pages (`NEXT_PUBLIC_SUPPORT_EMAIL`).
4. Whether any of the existing databases holds data that must be kept.
