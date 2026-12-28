# Operations

## Watch

- `GET /api/health` returns 503 when the database is unreachable. Point an uptime check at it.
- Admin console, Overview: "Scheduler" should say "just now". Several minutes means the worker or cron call has stopped, and **nothing is being published**.
- Admin console, Operations: failed jobs with their error, a retry button, and feature switches that pause sign-ups, AI or automatic publishing.
- Logs are one JSON object per line. An error shown to a user carries an `id`; search the logs for it.

## When something is wrong

| Symptom | Likely cause and fix |
|---|---|
| Posts stay "Scheduled" after their time | No worker. Start it, or check the Cloud Scheduler job gets 200 and not 401 (`CRON_SECRET`) |
| Post "Failed, check the platform" | The platform did not answer clearly. Look there first, then mark as posted or try again. It is never retried by itself |
| Account shows "Expired" | The person must reconnect it. Upcoming posts wait |
| "ENCRYPTION_KEY must be 32 bytes" | Set it with `openssl rand -base64 32`. Do not change it later: stored account tokens become unreadable |
| AI "paused until tomorrow" | `AI_DAILY_BUDGET_USD` was reached |
| Everybody hits rate limits at once | `TRUSTED_PROXY_HOPS` is too low, so all visitors look like one address |
| Paid, but still on Free | Webhook deliveries in Stripe. Resend the failed one; repeats are safe |

## Back up and restore

Back up three things: the database, the media bucket, and `ENCRYPTION_KEY` (somewhere other than the database backup).

```bash
pg_dump "$DIRECT_URL" -Fc -f growai-$(date +%F).dump
pg_restore --clean --if-exists --no-owner -d "$DIRECT_URL" growai-2026-12-28.dump
```

Prefer the provider's point-in-time recovery as well. Stop the worker before a restore. Afterwards, check posts that were scheduled between the backup and now before starting it again: they may already have gone out, and would be published twice. Practise a restore before you need one.

## Data requests

People can export and delete their own account in Settings, Your data. Deletion removes the workspaces they own, with files and stored tokens. Backups age out on your own schedule: state that period in the privacy notice. Old read notifications go after 90 days, page statistics after 400.

## Suspected break-in

1. Suspend the account in the admin console; its sessions stop at once.
2. To sign everyone out, change `NEXTAUTH_SECRET` and run `DELETE FROM "ApiToken" WHERE kind <> 'api_key';`.
3. Rotate provider keys. Read the audit log.
4. Kenya's Data Protection Act and the GDPR both expect notice to the regulator within 72 hours of learning of a breach of personal data. Get legal advice early.
