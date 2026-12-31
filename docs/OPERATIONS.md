# Operations

Running GrowAI on Render, the chosen host. The first release, step by step, is in [DEPLOYMENT.md](../DEPLOYMENT.md#3a-render); why Render, and other hosts, in [HOSTING.md](HOSTING.md). Break-ins and secret rotation are in [SECURITY.md](SECURITY.md).

**Nothing is deployed.** `render.yaml` has not been applied, so everything here about Render itself is untested. CI starts both images from an empty database (`scripts/try-images.sh`), which is the nearest check so far.

## What render.yaml creates

| Part | Setting | Why |
|---|---|---|
| Database `growai-db` | PostgreSQL 17, 1 GB memory, 5 GB disk, Frankfurt, `ipAllowList: []` | Reachable only from Render's private network |
| Group `growai-settings` | `NEXTAUTH_SECRET`, `ENCRYPTION_KEY` (made by Render), `CLIENT_IP_HEADER` | Shared by both services. Add provider keys here, in the dashboard |
| Web `growai-app` | `Dockerfile`, 512 MB, health check `/api/health` | Pages and API |
| Worker `growai-worker` | `Dockerfile.worker`, 512 MB, `npm run release` before each deploy, 120 seconds to stop | Publishing, reminders, syncs, email, AI team. Also migrates the database |
| `autoDeployTrigger: "off"` | both services | A push or merge deploys nothing |
| `previews: generation: "off"` | whole blueprint | No pull request copies |

There is no bucket in it. Until one is set up, uploads answer "not configured".

## What costs money

Each of these needs the owner's approval first. Prices were read on 29 December 2026; check them again.

| Item | Cost |
|---|---|
| Applying `render.yaml` | About $35 a month, starting at once ([details](HOSTING.md#comparison)) |
| Larger sizes, more copies, more disk, Render's Pro workspace | More each month |
| OpenAI | By use. `AI_DAILY_BUDGET_USD` caps the estimated spend of a day for the whole server; with a budget set, a model without a known price is refused until you set `AI_PRICE_INPUT` and `AI_PRICE_OUTPUT` |
| X API | By use |
| Bucket, email, domain | Small or free at first; see each provider |
| Stripe | A fee on each payment |
| Apple and Google developer accounts | See the [phone release guide](../growai_app/store/RELEASE.md) |

## Settings

[.env.example](../.env.example) is the list, with a comment on each. `npm run check:env` checks a set of values, and also runs before every migration through `npm run release`.

| Group | Without it |
|---|---|
| Required: addresses, `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `ENCRYPTION_KEY` | The worker's release step stops |
| `CRON_SECRET` | Fine with a worker; needed on hosts without one |
| `TRUSTED_PROXY_HOPS` or `CLIENT_IP_HEADER` | Rate limits may treat all visitors as one, or trust a faked address |
| AI, email, storage, Stripe, Google, social platforms | That feature says it is not set up |

`NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL` are fixed when the web image is built, so a change needs a new deploy. After changing a group, deploy both services.

## Release

1. CI is green for the commit.
2. If the release has a migration, note the time, so that you can restore to it.
3. Deploy `growai-worker`. It checks the settings and runs `prisma migrate deploy` before it starts.
4. Deploy `growai-app`. Its health check answers `503 migrating` until the database has the newest migration it was built with, and the old version keeps serving.
5. Follow the checks in [DEPLOYMENT.md](../DEPLOYMENT.md#5-check-the-release).

### Go back

- **Web or worker:** redeploy the earlier version from the service's page in Render.
- **Database:** migrations only go forward. The ones so far add tables and columns and copy data, so earlier code of this version can run on the newer database. The app from before the rebuild does not know about workspaces.
- **Bad data:** restore, as below. Prefer a new migration that corrects it.

## Watch

- `GET /api/health` answers 200 when the database is reachable and up to date, otherwise 503. Point an uptime check at it. It does not check the worker.
- Admin console, Overview: "Scheduler" should say "just now". Several minutes means the worker has stopped, and **nothing is being published**. There is no automatic alert for this.
- Admin console, Overview, also shows jobs by status, the oldest waiting job, stopped jobs with their error, AI cost and database size.
- Admin console, Operations: failed posts, announcements, tickets, and switches that pause sign-ups, AI or automatic publishing.
- Logs are one JSON object per line. An error shown to a user carries an `id`; search the logs for it.

The queue, from a database console:

```sql
SELECT status, type, count(*), min("runAt") AS oldest FROM "Job" GROUP BY 1, 2 ORDER BY 1, 2;
```

`queued` rows with an old `runAt` mean the worker is stopped or too slow. `dead` rows used all their attempts and can be tried again from the admin console. Failed posts are the exception: only the workspace can retry one, from its calendar, after checking the platform.

## When something is wrong

| Symptom | Likely cause and fix |
|---|---|
| Posts stay "Scheduled" after their time | No worker. Start it. On hosts with a scheduler, check that its call gets 200 and not 401 (`CRON_SECRET`). Also check the "Automatic publishing" switch |
| Post "Failed, check the platform" | The platform did not answer clearly. Look there first, then mark as posted or try again. It is never retried by itself |
| Account shows "Expired" | The person must reconnect it |
| "ENCRYPTION_KEY must be 32 bytes" | Set it with `openssl rand -base64 32`. Do not change it later: see [the effects](SECURITY.md#rotate-secrets) |
| AI "paused until tomorrow" | `AI_DAILY_BUDGET_USD` was reached. Days are UTC |
| AI team work stays queued | The worker does it; check the worker |
| Everybody hits rate limits at once | `CLIENT_IP_HEADER` or `TRUSTED_PROXY_HOPS` is wrong, so all visitors look like one address |
| Paid, but still on Free | Webhook deliveries in Stripe. Resend the failed one; repeats are safe |
| Web service never becomes healthy | `/api/health` says `migrating`: deploy the worker first. `unavailable`: the database cannot be reached |

## Back up and restore

Back up three things: the database, the media bucket, and `ENCRYPTION_KEY` (somewhere other than the database backup). Render keeps 3 days of point-in-time recovery, or 7 on its Pro workspace. Keep a copy elsewhere as well:

```bash
pg_dump "$DIRECT_URL" -Fc -f growai-$(date +%F).dump
pg_restore --clean --if-exists --no-owner -d "$DIRECT_URL" growai-2026-12-28.dump
```

`ipAllowList` is empty, so these commands work only from inside Render, or after adding your address for a short time. Remove it afterwards.

1. Stop the worker before a restore.
2. Restore. The command above replaces what is in the target database, so check the address twice.
3. Look at posts that were scheduled between the backup and now. They may already have gone out, and would be published twice.
4. Start the worker.

No restore has been practised yet. Do one before the first real customer.

## Keep test copies away from production

- Render previews are off. Leave them off, or give them a database of their own first.
- On Vercel, a preview reads only `PREVIEW_DATABASE_URL`; the build stops if it is missing or is the production database. Other hosts have no such check, so give each environment its own `DATABASE_URL`.
- Never put production addresses in a local `.env`. `npm run admin:grant` is the one command that is meant to run against production.
- `npm test` and the browser tests start their own databases. `TEST_DATABASE_URL` must only ever name an empty one.

## Scaling

Measure first: no load test has been done.

| Sign | Do |
|---|---|
| Memory near 512 MB, or restarts | One size up. Uploads are held in memory while they are checked |
| Slow pages with low database load | A second copy of the web service. Sessions, rate limits and the queue are in PostgreSQL, so copies can share the work |
| Old `queued` jobs with a running worker | A second worker. Two workers never take the same job |
| Many connections or slow queries | A larger database, then a pooler for `DATABASE_URL`, with `DIRECT_URL` still direct |

More than one web copy needs the bucket, because local files are not shared.

## Data requests

People can export and delete their own account in Settings, Your data. Deletion removes the workspaces they own, with files and stored tokens; what remains is listed in [SECURITY.md](SECURITY.md#export-and-deletion). Backups age out on your own schedule: state that period in the privacy notice.

The worker clears old operational rows every hour: finished jobs after 30 days, read notifications after 90, page statistics after 400.
