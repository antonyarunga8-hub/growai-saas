# API and integration guide

The web app, the phone app and API keys all use `/api/v1`. This guide was written from the route files on 29 December 2026; when they differ, the code is right. No public address exists yet, so examples use `https://app.example.com`.

## Sign-in

| Way | For | How |
|---|---|---|
| Session cookie | The web app | next-auth at `/api/auth/*`; lasts up to 30 days |
| Access token `gat_…` | The phone app | `Authorization: Bearer …`; lasts one hour |
| API key `gak_…` | Your own software | `Authorization: Bearer …`; lasts until revoked |

### Phone tokens

```bash
curl -X POST https://app.example.com/api/v1/auth/token \
  -H 'Content-Type: application/json' \
  -d '{"grant":"password","email":"you@example.com","password":"…","device":"My phone"}'
```

The answer has `accessToken`, `refreshToken`, `expiresIn` (seconds) and `user`. With two-step sign-in on, the first call answers `401` with code `mfa_required`; send it again with `code`. A wrong code gives `mfa_invalid`.

Renew with `{"grant":"refresh","refreshToken":"grt_…"}`. A refresh token lasts 60 days and **works once**: using it again ends the whole session, so never renew twice at the same time. End a session with `DELETE /auth/token` and `{"refreshToken":"…"}`.

### API keys

Owners and admins create keys in Settings, API keys. The workspace owner must be on the Agency plan. The key is shown once.

- A key belongs to one workspace and has the role of the person who made it. It stops working if that person leaves, is suspended or resets a forgotten password. Changing a known password leaves it working.
- Keys work only on endpoints whose permission below is `review`, `read`, `write` or `approve`. Others answer `403`.

```bash
curl https://app.example.com/api/v1/r/contacts?limit=5 -H 'Authorization: Bearer gak_…'
```

### Workspace

Send `X-Workspace-Id` to choose a workspace. If you are not a member the answer is `403`. Without the header, the browser's `growai_ws` cookie is used, then your oldest membership. API keys do not need the header.

### Requests from browsers

Cookie-authenticated writes from another site are refused. There are no CORS headers, so call the API from a server or an app, not from another website's scripts.

## Errors

```json
{ "error": "Your plan includes 100 contacts. Upgrade to add more.", "code": "plan_limit" }
```

`error` can be shown to a person. Decide on `code`. Validation errors add `details`; unexpected errors add an `id` to quote to support.

| Status | Codes |
|---|---|
| 400 | `invalid`, `invalid_post`, `invalid_relation`, `invalid_token`, `unsupported`, `limit`, `delivery_failed`, `rights_expired` |
| 401 | `unauthorized`, `invalid_credentials`, `mfa_required`, `mfa_invalid` |
| 402 | `plan_limit` |
| 403 | `forbidden`, `wrong_account` |
| 404 | `not_found`, also for records of another workspace |
| 409 | `conflict`, `invalid_state`, `needs_approval`, `disabled` |
| 413, 415 | `too_large`, `unsupported_type` |
| 422 | `unsafe`: declined by the content check or by the model |
| 429 | `rate_limited`, `busy` |
| 500 | `internal` |
| 502 | `ai_invalid`, `ai_unavailable`, `platform_error` |
| 503 | `not_configured`, `paused`, `budget` |

## Rate limits

Signed-in requests share 300 a minute per user, unless the tables below give an endpoint its own limit. Those are counted per user and exact address. Public endpoints count per visitor address. There is no `Retry-After` header; wait for the period to pass. A JSON body can be at most 2 MB (`too_large`).

Further limits: in 15 minutes, 10 password sign-ins per account from one address, 100 from one address and 200 per account, 3 reset emails per address an hour, 20 AI runs per user a minute, and the plan's daily AI allowance.

## Pages of results

Lists marked "paged" take `page` (from 1) and `limit` (default 25, at most 100 unless noted) and answer `items` and `total`.

## Records: `/r/[resource]`

One set of endpoints serves every record type. `GET /schema` lists the types with their fields, options and which are required. API keys cannot call it: use a signed-in session, or read `src/lib/resources/definitions.ts`.

Types: `contacts`, `companies`, `deals`, `activities`, `tasks`, `segments`, `campaigns`, `deliverables`, `support-requests`, `products`, `orders`, `affiliates`, `content`, `knowledge`, `templates`, `landing-pages`, `objectives`, `competitors`, `quarters`, `pillars`, `channels`, `briefs`.

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/r/[resource]` | read | Paged, `limit` up to 200. `q` searches; any select, relation, bool or tags field filters; `sort` and `dir=asc\|desc`. `format=csv` gives up to 5,000 rows |
| POST `/r/[resource]` | write | Create |
| GET `/r/[resource]/[id]` | read | The record, earlier versions where kept, progress for campaigns with a target, and activity and tasks for contacts, companies, deals and campaigns |
| PATCH `/r/[resource]/[id]` | write | Change the fields sent |
| POST `/r/[resource]/[id]` | write | `{"action":"restore","revisionId":"…"}`. Versions are kept for campaigns, knowledge, templates and landing pages |
| DELETE `/r/[resource]/[id]` | write | Delete |

The Client role may also read `content` (without drafts) and `deliverables`. Money is in whole cents (`valueCents`). Dates are ISO 8601. Unknown and read-only fields are refused.

```bash
curl -X POST https://app.example.com/api/v1/r/contacts -H 'Authorization: Bearer gak_…' \
  -H 'Content-Type: application/json' -d '{"name":"Example person","email":"person@example.com","stage":"lead"}'
```

## Other endpoints

Paths are under `/api/v1`. "Signed in" means any member, but not an API key. A limit such as 10/h is that endpoint's own rate limit.

### Account

| Method and path | Permission | Purpose |
|---|---|---|
| POST `/auth/register` | public, 10/h | Create an account. The answer is the same if the address is already used |
| POST `/auth/forgot` | public, 10/h | Email a reset link, valid for an hour |
| POST `/auth/reset` | public, 10/h | Set a new password with the link's token. Ends every session and revokes API keys |
| POST `/auth/verify` | public, 20/h | Confirm an email address |
| POST, DELETE `/auth/token` | public, 60/h | Phone sign-in and renewal; sign-out |
| GET, PATCH `/me` | signed in | Profile, workspace, permissions and limits; change name, time zone, notification choices |
| DELETE `/me` | signed in, 5/h | Delete the account. Body: `confirmEmail`, and `password` when the account has one (`password_required`) |
| GET `/me/export` | signed in, 5/h | Download your data as JSON |
| POST `/me/password` | signed in, 5 per 15 min | Change the password and sign out everywhere |
| GET, POST `/me/mfa` | signed in; POST 20 per 15 min | Two-step sign-in: `start`, `confirm`, `disable` |
| GET, POST `/notifications` | signed in | List; mark as read |
| GET, POST `/support` | signed in; POST 20/h | Your requests to GrowAI support; open or reply |
| GET, POST `/academy` | signed in | Lessons and your progress |
| GET, POST `/tutorials` | signed in | Guided tours and your place in them |
| GET `/schema` | signed in | Record types, modules, AI tools, platforms and what each allows |
| GET, POST `/billing` | signed in; POST 20 per 10 min | Plan and payments; a Stripe checkout or portal address |

### Workspace and team

| Method and path | Permission | Purpose |
|---|---|---|
| POST, PUT `/workspaces` | signed in | Create; switch this browser to another |
| PATCH `/workspaces/current` | manage | Name, brand, platforms, time zone, currency, weekly target, approval |
| DELETE `/workspaces/current` | owner | Delete. Body: `confirmName` |
| GET `/members` | read | Members, open invitations, seats |
| POST `/members` | manage, 30/h | Invite. The answer has the link, for when email is not set up |
| PATCH `/members/[id]` | manage | Change role |
| DELETE `/members/[id]` | manage, or yourself | Remove, or leave |
| DELETE `/invitations/[id]` | manage | Withdraw an invitation |
| POST `/invitations/accept` | signed in, 20/h | Accept with the token, as the invited address |
| GET, POST, DELETE `/api-keys` | manage | List, create, revoke |
| GET `/activity` | manage | Audit log of the workspace. Paged, up to 50 |
| GET `/agency` | signed in | Summary of every workspace you own or administer |

### Content and publishing

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/content/[id]` | review | Text, versions and reviews |
| POST `/content/[id]` | review, then by action | `submit`, `archive`, `reopen`, `restore` need write; `approve`, `request_changes` need approve |
| GET `/posts` | review | Up to 500. `from`, `to` (100 days at most), `platform`, `status`, `campaignId`, `order=desc` |
| POST `/posts` | write | Schedule. `mode` is `reminder` (default) or `auto`, which needs `socialAccountId` |
| GET, PATCH, DELETE `/posts/[id]` | review; write; write | One post. `DELETE ?series=true` ends the series |
| POST `/posts/[id]` | review, then by action | `approve`, `reject` need approve; `retry`, `mark_published`, `metrics` need write |
| GET, POST `/media` | read; write, 60 per 10 min | Library (paged); upload a `file` of up to 4 MB as form data; send bigger ones, up to 25 MB, in parts. JPEG, PNG, GIF, WebP, MP4, PDF |
| POST `/media/parts` | write, 240 per 10 min | One part of up to 4 MB: `?uploadId=<32 hex>&part=0`. Then POST `/media` with form fields `uploadId`, `parts`, `name`. At most five unfinished uploads each |
| GET, PATCH, DELETE `/media/[id]` | read; write; write | The file; details or `public`; delete |
| GET, PUT `/bio` | read; write | Bio page and its links |

### AI

| Method and path | Permission | Purpose |
|---|---|---|
| POST `/ai/[tool]` | write | Run a studio tool. Tools and inputs are in `GET /schema` |
| GET `/generations` | read | History. Paged; `q`, `tool`, `favorite=true` |
| PATCH, DELETE `/generations/[id]` | write | Edit or favourite; delete |
| GET, POST, PUT `/director` | read; write; write | Marketing plans; create `weekly` or `monthly`; turn a plan into tasks |
| GET `/team` | read | Roles, settings, last 30 days, assignments (paged, up to 50) |
| POST `/team` | write, 30 per 10 min | Assign work: `role`, `capability`, optional `assignment`, `quarterId`, `week` |
| GET `/team/[id]` | read | One assignment with evidence and proposals |
| POST `/team/[id]` | write; consequential actions also need approve | `review` with the ids to `approve`, the rest are declined; or `retry` |
| PUT `/team/settings` | manage | Switch a role on or off, `ask` or `drafts`, standing instructions |

### Planning, results and relationships

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/quarters` | read | 90-day plans. Create and edit them through `/r/quarters` |
| GET, POST `/quarters/[id]` | read; write, 60 per 10 min | Whole plan; `lay_out`, `review`, `note` |
| POST `/briefs/[id]` | write | `draft`, `adapt`, `schedule` |
| GET, POST `/analytics` | read; write | Overview for `days` (7 to 365); add figures by hand or from CSV |
| GET, POST `/reports` | review; write, 30 per 10 min | List; create |
| GET, DELETE `/reports/[id]` | review; write | Read, or `format=csv`; delete |
| POST `/crm/import` | write, 20 per 10 min | Add contacts from `csv` text. `dryRun: true` only checks |
| GET `/crm/overview` | read | Stages, pipelines, top customers |
| GET `/segments/[id]/contacts` | read | Contacts that match now. Paged |
| GET, POST `/competitors` | read; write, 30 per 10 min | Comparison; `sync` or `record` |
| GET `/inbox` | read | Conversations. Paged; `status`, `platform`, `sentiment`, `mine=true` |
| GET, PATCH `/inbox/[id]` | read; write | Messages; status, assignee, follow-up |
| POST `/inbox/[id]` | write, 60 per 10 min | `reply`, `note`, `assist`, `create_contact` |

### Connections and automation

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/social` | read | Accounts, without credentials, and what each platform allows |
| POST `/social/connect/[platform]` | manage | The address where the person signs in |
| GET `/social/callback/[platform]` | the person who started, in a browser; 30 per 10 min | Where the platform returns to |
| POST, DELETE `/social/[id]` | write, 10 per 10 min; manage | Sync now; disconnect and erase credentials |
| GET, POST `/workflows` | read; manage | Automations, runs, triggers and actions; create |
| PATCH, DELETE `/workflows/[id]` | manage | Change; delete |
| POST `/workflow-runs/[id]` | approve | `approve`, `reject`, `retry` |
| GET, POST `/webhooks` | manage | List; create, up to 20 per workspace |
| PATCH, POST, DELETE `/webhooks/[id]` | manage; POST 10 a minute | On or off; send a test; delete |

### Staff

| Method and path | Permission | Purpose |
|---|---|---|
| GET `/admin/overview` | support staff | Users, AI cost, jobs, services |
| GET, PATCH `/admin/users` | support staff; super admin | Find; suspend, change plan or staff role |
| GET, POST `/admin/operations` | support staff | Switches, announcements, tickets, failed posts. Everything but replying needs super admin |
| GET `/admin/audit` | super admin | Whole audit log |

### Outside `/api/v1`, and public

| Method and path | Access | Purpose |
|---|---|---|
| POST `/api/v1/public/[surface]/[slug]` | public, 120 a minute; forms 8 an hour | `surface` is `bio` or `landing`. `view`, `click`, `lead`, `order` |
| GET `/api/health` | public | `ok`, or `503` with `migrating` or `unavailable` |
| GET, POST `/api/cron/tick` | `Bearer <CRON_SECRET>` | Scheduler for hosts without a worker |
| POST `/api/hooks/[token]` | secret address | Incoming webhook |
| POST `/api/webhooks/stripe` | Stripe signature | Billing events |
| GET `/go/[code]`, `/m/[key]` | public | Affiliate redirect; media that was shared |

## Webhooks from GrowAI

An automation with the "Send a webhook" action posts to your address. Create the webhook first and store the secret (`whs_…`), which is shown once. The address must be `https`, on the public internet, and must not redirect.

| Header | Value |
|---|---|
| `X-GrowAI-Event` | `automation.run` or `test` |
| `X-GrowAI-Delivery` | Id. It stays the same when a delivery is repeated, so use it to skip repeats |
| `X-GrowAI-Signature` | `t=<unix seconds>,v1=<hex>` |

The body is `{"id","event","data","sentAt"}`. The signature is HMAC-SHA256 with the whole secret, prefix included, over the time, a dot and the exact body:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function verify(secret, header, rawBody) {
  const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "") ?? [];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // refuse old messages
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest();
  return timingSafeEqual(expected, Buffer.from(v1, "hex"));
}
```

Answer with a 2xx within 10 seconds. Connection problems, 408, 429 and 5xx are tried again, four attempts in all; other answers are not. Each new attempt has a new time and signature.

## Webhooks to GrowAI

Create an incoming webhook to get a private address, shown once. Anyone who has it can use it: treat it like a password, and delete the webhook if it leaks. There is no signature check.

```bash
curl -X POST https://app.example.com/api/hooks/<token> -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: order-1042' -d '{"event":"signup","name":"Example person","email":"person@example.com"}'
```

`event`, `name`, `email` and `message` are optional text; other fields are ignored. `202` means accepted. The same `Idempotency-Key` starts each automation only once. Limits: 64 KB, 60 calls a minute per address. Nothing happens unless an enabled automation uses the "Another app sends a webhook" trigger.

## Stripe

The signature is checked with `STRIPE_WEBHOOK_SECRET`, each event is applied once, and older events never overwrite newer ones. Events to select are in [DEPLOYMENT.md](../DEPLOYMENT.md#4-connect-services).

## Social platforms

What each one can do, and the approval it needs, is in [INTEGRATIONS.md](INTEGRATIONS.md). None has been tried against the real platform. The server needs:

| Platform | Settings | Access the code asks for |
|---|---|---|
| Facebook Pages | `META_APP_ID`, `META_APP_SECRET` | `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`, `pages_read_user_content`, `pages_manage_engagement` |
| Instagram | the same Meta app | `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments` |
| Threads | `THREADS_APP_ID`, `THREADS_APP_SECRET` | `threads_basic`, `threads_content_publish`, `threads_manage_insights` |
| LinkedIn | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | `openid`, `profile`, `w_member_social` |
| X | `X_CLIENT_ID`, `X_CLIENT_SECRET` | `tweet.read`, `tweet.write`, `users.read`, `offline.access` |
| Reddit | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` | `identity`, `submit` |
| YouTube | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; `YOUTUBE_API_KEY` for competitor figures | `youtube.force-ssl`, `yt-analytics.readonly` |
| TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | `user.info.basic`, `user.info.profile`, `user.info.stats` |

Connecting finishes in a browser signed in as the same person who started it. A phone token or API key cannot complete it.
