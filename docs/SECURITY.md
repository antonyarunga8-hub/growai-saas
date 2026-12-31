# Security and incident response

What the code does, where, and what it does not do. GrowAI has had no penetration test or outside review and holds no security certification. The controls below are covered by automated tests where noted, not proven in production: nothing is deployed.

## Report a problem

There is no public security address yet, because no mailbox has been chosen. Until there is one, use GitHub's private vulnerability reporting on this repository if the owner has turned it on, or tell the owner directly. Do not open a public issue with details of a weakness, and do not test against other people's data.

**Owner:** choose a mailbox, set `NEXT_PUBLIC_SUPPORT_EMAIL`, and add the address here before launch.

## Controls

### Accounts and sessions

| Control | Detail | Code |
|---|---|---|
| Passwords | scrypt with a random salt, at least 10 characters. The same work is done for unknown emails, so timing does not reveal accounts | `src/lib/crypto.ts` |
| Sign-in limit | In 15 minutes: 10 tries per account from one address, 100 from one address, 200 per account. Web and phone together, codes included | `src/lib/auth.ts` |
| Web session | Signed cookie, up to 30 days. A version number on the user is checked on every request, so sessions can be ended at once | `src/lib/auth.ts`, `src/lib/context.ts` |
| Phone session | One-hour access token and 60-day refresh token, stored only as hashes. A refresh token works once; reuse ends the session and is logged | `src/lib/tokens.ts` |
| API keys | Stored as hashes, tied to one workspace, refused on account and administration endpoints | `src/lib/http.ts`, `src/app/api/v1/api-keys/route.ts` |
| Reset and verification links | Work once, stored as hashes. Reset links last an hour, verification links a day | `src/lib/tokens.ts` |
| No account discovery | Registration and reset answer the same for known and unknown addresses | `src/app/api/v1/auth` |

### Two-step sign-in

Optional, with any authenticator app (`src/lib/mfa.ts`). The key is encrypted, each code works once, and there are ten recovery codes stored as hashes. Turning it off needs the password and a code. It protects password sign-in only: signing in with Google relies on Google's own second step.

### Workspaces

Membership is checked on every request, each route names its permission, and queries filter by workspace. Records of other workspaces answer "not found". `tests/integration/platform.test.ts` tries this for every record type. Separation is in application code, not in the database.

### Encryption

Social account tokens, two-step keys and outgoing webhook secrets are encrypted with AES-256-GCM, bound to their own record, so that a value copied to another row cannot be read (`src/lib/crypto.ts`). They are never sent to clients or included in exports. Everything else relies on the host's own disk encryption. HTTPS comes from the host.

### Requests

| Control | Detail | Code |
|---|---|---|
| Cross-site writes | Cookie-authenticated writes must come from the same origin | `src/lib/http.ts` |
| Rate limits | Counted in PostgreSQL, so they hold across servers | `src/lib/rate-limit.ts` |
| Validation | Strict schemas; unknown fields refused. Links must be http or https | `src/lib/http.ts`, `src/lib/resources/schema.ts` |
| Headers | Content policy, no framing, no sniffing, HSTS in production | `next.config.ts` |
| CSV | Cells that would run as a formula are neutralised | `src/lib/resources/engine.ts` |
| Stripe | Signature checked, each event applied once | `src/app/api/webhooks/stripe/route.ts` |
| Social sign-in | Signed state for 10 minutes, tied to the person who started | `src/app/api/v1/social` |

### Uploads

Up to 25 MB. The type is decided from the bytes, not the name; only JPEG, PNG, GIF, WebP, MP4 and PDF are accepted. Files are served with a sandboxing policy, PDFs as downloads, and only to members unless someone shares the file (`src/lib/storage.ts`, `src/lib/uploads.ts`). One request carries at most 4 MB, a person may have five unfinished uploads, and unfinished parts are deleted after about an hour. Files are not scanned for malware.

### Calls to addresses customers choose

Outgoing webhooks go only to `https` addresses on the public internet. The address actually connected to is checked, so changing DNS after validation does not help. Redirects are not followed (`src/lib/webhooks.ts`).

### AI

Nothing consequential happens without a person: see [the approval rule](ARCHITECTURE.md#the-approval-rule). Inputs pass a moderation check. Prompts, brand details, knowledge documents marked for AI, results and, for replies, comments are sent to OpenAI.

### Audit log

Sign-ins, security changes, billing, exports, deletions, staff actions and applied AI actions are recorded in `AuditLog` (`src/lib/audit.ts`). Owners and admins see their workspace's part in Settings, Activity log. Nothing removes old entries. Anyone with access to the database can change them.

### Export and deletion

`src/lib/account.ts`. The export leaves out password, token and two-step secrets. Deletion needs the account's email typed again, and the password if there is one. Work made in other people's workspaces passes to their owners. It cancels the Stripe subscription first, then removes files, owned workspaces and the user. What remains:

- Posts, AI results and a bio page made in somebody else's workspace. They pass to that workspace's owner.
- Audit entries, without the workspace link. An invitation entry holds the invited address.
- Records at Stripe, OpenAI, the email provider and social platforms, under their own rules.
- Backups, until they expire.
- Any file that the storage service failed to delete; this is logged.

### Phone app

- Tokens are kept in the Keychain or in Keystore-backed storage (`growai_app/lib/api.dart`). Other answers are cached in memory only.
- `growai_app/tool/platforms.sh` turns off Android backups and allows plain HTTP only in debug builds. A release build without an `https://` address shows a message and does nothing else.
- `growai_app/tool/check-release.sh` checks the built APK in CI for those settings and for unexpected permissions.
- Reminder texts never contain a post, name or task title.
- There is no certificate pinning, app lock or check for rooted phones.

### Suspended accounts

Suspending a workspace's owner stops sign-in, publishing and automations, and takes the public pages, shared files, short links and incoming webhook addresses offline (`ACTIVE_WORKSPACE` in `src/lib/context.ts`).

### Browser alerts

Sent only to the push services of Google, Mozilla, Microsoft and Apple. They carry a title, encrypted for that browser. Signing out, a password change or a suspension ends them (`src/lib/push.ts`).

## Known limits

| Limit | What it means |
|---|---|
| Sign-in limits can still be used up | Someone with many network addresses can reach 200 tries on one account and block it for 15 minutes |
| Email addresses need not be verified | An account can be used before its address is confirmed. The real owner of the address takes it over with a password reset, which also removes two-step sign-in set up before |
| Clients can read earlier versions of content | A client who may review an item can also open its history |
| Inline scripts are allowed by the content policy | Next.js needs them without per-request rendering |
| Visitor addresses are stored briefly | Rate limit rows contain the network address until the hourly clean-up |
| Rate limits behind Render are untested | They trust Cloudflare's header. Do the check in [DEPLOYMENT.md](../DEPLOYMENT.md#3a-render) step 7 |
| No automatic alerts | Nobody is told of failed sign-ins, a stopped worker or errors |
| An old static upload is still online | `growai-saas-app.web.app` serves compiled files of the earlier version. See [DEPLOYMENT.md](../DEPLOYMENT.md) |

## Rotate secrets

Change a value in the host's settings, deploy web and worker, then check. Make the new key before removing the old one where the provider allows two.

| Secret | Effect of changing it |
|---|---|
| `NEXTAUTH_SECRET` | Everyone on the web is signed out, and social connections in progress must start again. Phone sessions and API keys keep working |
| `ENCRYPTION_KEY` | Social account tokens, two-step keys and outgoing webhook secrets become unreadable. There is no tool to re-encrypt them. See below |
| `CRON_SECRET` | Update the scheduler that calls `/api/cron/tick` |
| Database password | Update `DATABASE_URL` and `DIRECT_URL`. On Render both come from the database |
| `STRIPE_WEBHOOK_SECRET` | Events are refused until the new one is deployed; resend them from Stripe |
| `STRIPE_SECRET_KEY`, `OPENAI_API_KEY`, `RESEND_API_KEY`, S3 keys, `YOUTUBE_API_KEY` | That feature fails until deployed |
| Social app secrets, `GOOGLE_CLIENT_SECRET` | New connections and token renewal fail until deployed |
| Android upload key | Ask Google for an upload key reset. See the [release guide](../growai_app/store/RELEASE.md) |

**Changing `ENCRYPTION_KEY`** is for when it has leaked. Then:

1. Tell people: every social account must be connected again, and outgoing webhooks must be made again.
2. Back up the database. Stop the worker, change the key and deploy.
3. Clear what can no longer be read:

   ```sql
   UPDATE "SocialAccount" SET "accessTokenEnc" = NULL, "refreshTokenEnc" = NULL, status = 'expired' WHERE "accessTokenEnc" IS NOT NULL;
   DELETE FROM "WebhookEndpoint" WHERE direction = 'out';
   ```

4. Two-step codes stop working, but recovery codes still do. People should sign in with one, turn two-step sign-in off and on again. For someone without recovery codes, confirm who they are before clearing their two-step fields.
5. If social tokens may have leaked too, also revoke the app's access at each platform.

## Suspected break-in

1. **Write down** the time and what you saw. Keep logs before they expire.
2. **Contain.** Suspend the account in the admin console; its web and phone sessions and API keys stop at once. Pause sign-ups, AI or automatic publishing with the switches in Operations.
3. **Sign everyone out** if needed: change `NEXTAUTH_SECRET`, then

   ```sql
   DELETE FROM "ApiToken" WHERE kind <> 'api_key';
   ```

   If API keys may be affected, delete those rows as well; customers must make new ones.
4. **Rotate** every secret the attacker could have seen.
5. **Find out** what was reached: the audit log, host logs, and the access logs of Stripe, OpenAI, the bucket and the social platforms.
6. **Tell people.** Kenya's Data Protection Act and the GDPR both expect notice to the regulator within 72 hours of learning of a breach of personal data, and sometimes to the people affected. Get legal advice early.
7. **Recover** from a backup made before the break-in if data was changed: [restore](OPERATIONS.md#back-up-and-restore).
8. **Learn.** Fix the cause, add a test, and record what happened.
