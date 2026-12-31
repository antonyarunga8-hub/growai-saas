# Deployment

GrowAI needs Vercel or a container host, PostgreSQL 14 or newer, and a private S3-compatible bucket. Firebase Hosting alone cannot run it. The chosen host is Render, section 3a. [docs/HOSTING.md](docs/HOSTING.md) has the comparison.

> **The site at growai-saas-app.web.app.** The earlier `firebase.json` uploaded `.next/server/app`, which put compiled server code on a public address and gave the site no API, so nothing there could sign in or save. That file has been removed. The old upload stays online until you replace it or run `firebase hosting:disable`. Hosting rewrites to Cloud Run are not a fix either: Firebase Hosting [strips every cookie except `__session`](https://firebase.google.com/docs/hosting/manage-cache#using_cookies), which breaks sign-in.

## 1. Prepare

1. Create PostgreSQL. With a pooler (Supabase, Neon), point `DATABASE_URL` at the pooler and `DIRECT_URL` at the database itself.
2. Create a private bucket (S3, R2, or Google Cloud Storage with HMAC keys and `S3_ENDPOINT=https://storage.googleapis.com`).
3. Store every value from [.env.example](.env.example) in the host's secret manager. The app needs the "Required" block; every other block switches on one feature.
4. Run `npm run check:env` with those values. It names what is missing or malformed and never prints a value.

## 2. Migrate the database

**New database:** `npx prisma migrate deploy`

**A database that already exists from `prisma db push`:** back it up, then tell Prisma the original tables are there before migrating. Do this once.

```bash
pg_dump "$DIRECT_URL" -Fc -f before-v2.dump
npx prisma migrate resolve --applied 0_init
npx prisma migrate deploy
```

The migration moves every user into a workspace of their own and carries captions, ideas, growth plans, reply templates, posts and bio pages over. The old tables are kept. A test runs it against a copy of the original schema with data. Do not use `prisma db push` on production again.

## 3a. Render

[render.yaml](render.yaml) describes everything: the web app, the worker and a private PostgreSQL 17 database, all in Frankfurt. **Creating it starts paid services, about $35 a month.** Nothing deploys by itself afterwards: automatic deployments and pull request copies are off.

**Before you start**

1. Create the bucket (Cloudflare R2, for example) and a key that can only use that bucket. Add a lifecycle rule that deletes objects under `parts/` after one day, as a second net for abandoned uploads. Media uploads are off until this is done.
2. If an existing database holds data you need, stop and plan the move first: Render starts with an empty one.

**First release**

1. Sign up at render.com, connect GitHub for this one repository, then choose **New, Blueprint** and pick the branch.
2. Check the list and the price, then apply. The worker prepares the database, and the web app goes live once that is done.
3. If the web address is not `https://growai-app.onrender.com`, because that name was taken, correct both addresses in `render.yaml` and deploy again.
4. Copy `ENCRYPTION_KEY` from the `growai-settings` group into a password manager. Database backups cannot restore it.
5. Add provider keys to the `growai-settings` group, using the names in [.env.example](.env.example), then deploy both services again. Never put them in `render.yaml`. `NEXT_PUBLIC_SUPPORT_EMAIL` goes on `growai-app` itself, because it is needed while the app is built.
6. Follow section 5.
7. **Check rate limits.** They rely on the visitor address in Cloudflare's header, which has not been tested on Render itself. This pretends to be 12 different visitors, so it must end in `429`. If every answer is `400`, visitors can fake their address: remove `CLIENT_IP_HEADER` and ask for help before opening to the public.

   ```bash
   for i in $(seq 12); do curl -s -o /dev/null -w '%{http_code} ' -X POST -H "cf-connecting-ip: 198.51.100.$i" -H 'Content-Type: application/json' -d '{}' https://growai-app.onrender.com/api/v1/auth/register; done
   ```

   Straight afterwards, open the sign-up page on a phone using mobile data. It must still accept a new account, which shows that visitors do not share one limit.

**Your own domain:** add it to `growai-app` in the dashboard, change both addresses in `render.yaml`, and update the Google, Stripe and social platform redirect addresses.

**Later releases:** deploy `growai-worker` first, because it migrates the database, then `growai-app`. A web version that needs a migration waits for it while the old version keeps serving.

**Backups:** Render can restore the database to any point in the past 3 days, or 7 on its Pro workspace. Bucket files and `ENCRYPTION_KEY` are not included.

## 3b. Vercel

**Plan.** Vercel's [terms](https://vercel.com/legal/terms) limit the free Hobby plan to personal or non-commercial use, so selling GrowAI subscriptions needs Pro. Hobby is also limited to [one cron run a day](https://vercel.com/docs/cron-jobs/usage-and-pricing), which is not enough to publish posts on time.

1. **Database and bucket:** create both outside Vercel (section 1). `DATABASE_URL` must be the pooled address, because many copies of the app run at once. Choose a Vercel function region near the database.
2. **Settings:** framework preset Next.js, root directory empty, and build, install and output settings left at their defaults.
3. **Environment variables:** add the values from `.env.example` for **Production** only, then redeploy. `NEXT_PUBLIC_APP_URL` and `NEXTAUTH_URL` are the final `https://` address, and `NEXT_PUBLIC_APP_URL` is fixed when the app is built. Leave `TRUSTED_PROXY_HOPS` at `1`.
4. **Previews:** set `PREVIEW_DATABASE_URL` for **Preview** to a separate database, and migrate it like production. Previews never use `DATABASE_URL`: without a database of their own, or with the production one, the build stops. Give them their own bucket too, or none.
5. **Migrations:** Vercel does not run them. From a trusted computer, with the production `DATABASE_URL` and `DIRECT_URL` set, run `npx prisma migrate deploy` before each release that adds one.
6. **Background work:** `CRON_SECRET` must be set. On Pro, add this to `vercel.json`. Do not add it on Hobby, because the deployment would then fail.

   ```json
   "crons": [{ "path": "/api/cron/tick", "schedule": "* * * * *" }]
   ```

   Any other scheduler that can call the address in 3c every minute also works. Vercel Cron runs only for the production deployment, may skip or repeat a run, and does not retry. GrowAI allows for this: a missed run is picked up by the next one, and a repeat does nothing.

**Automatic deployments are off.** `vercel.json` sets `git.deploymentEnabled` to `false`, so neither a push nor a merge deploys anything. Remove that line once the settings above are in place.

Vercel refuses requests over 4.5 MB, so the apps send larger files in 4 MB parts to `/api/v1/media/parts`. Abandoned parts are deleted after an hour by the background work.

## 3c. Google Cloud Run

```bash
gcloud builds submit --config cloudbuild.yaml --substitutions=_APP_URL=https://app.example.com,_SUPPORT_EMAIL=help@example.com,_REPO=europe-west1-docker.pkg.dev/PROJECT/growai
```

1. **Migration:** create a Cloud Run job from the `worker` image with the command `npm run release`. Run it before each release.
2. **Web:** deploy the `web` image, port 8080. Set `TRUSTED_PROXY_HOPS=1`, or `2` behind an external load balancer.
3. **Background work:** in Cloud Scheduler, send `POST https://app.example.com/api/cron/tick` every minute with the header `Authorization: Bearer <CRON_SECRET>` and a 300 second deadline. Instead, you can run the `worker` image anywhere that keeps a process alive.
4. Map your domain to the web service.

Cloud Run disks are temporary, so the bucket is required here.

## 3d. One server

```bash
cp .env.example .env        # fill in, and add POSTGRES_PASSWORD
docker compose up -d --build
```

This starts PostgreSQL, runs migrations, then the web app on `127.0.0.1:8080` and the worker. Put Caddy or nginx in front for HTTPS. Use a letters-and-digits database password, because it becomes part of an address.

## 4. Connect services

| Service | What to set up |
|---|---|
| Google sign-in | Redirect address `/api/auth/callback/google`. The same client connects YouTube with `/api/v1/social/callback/youtube` |
| Stripe | Two monthly prices, and a webhook to `/api/webhooks/stripe` for `checkout.session.completed`, `customer.subscription.created`, `.updated`, `.deleted`, `invoice.paid`, `invoice.payment_failed`. Turn on the customer portal, including plan changes |
| Resend | Verify the sending domain. Until then password reset and invitations by email do not arrive |
| Social platforms | See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) |

## 5. Check the release

1. `/api/health` answers `{"status":"ok"}`.
2. Register, then `npm run admin:grant -- you@example.com` with the production `DATABASE_URL`.
3. Admin console, Overview: the scheduler was seen "just now", and the services you set up say Configured.
4. Schedule a reminder post two minutes ahead and wait for the notification.
5. Use Stripe test mode for one upgrade and one cancellation before switching to live keys.

## Going back

Deploy the previous image. The migration deletes no data, but the old app does not know about workspaces: anything created since is invisible to it.

## Phone app

See [growai_app/README.md](growai_app/README.md). Store releases need your own Apple and Google Play developer accounts and signing keys.
