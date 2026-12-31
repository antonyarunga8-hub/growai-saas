# Pre-launch audit

30 December 2026, branch `feat/growai-platform`, pull request 1. Everything here was read, not changed: no database, hosting, Vercel or Firebase setting was touched, and no secret value was opened.

## Decisions

| Question | Answer | What it rests on | Who acts |
|---|---|---|---|
| Is there data in the old database? | **Unknown** | The dashboard needs the owner's sign-in | Owner signs in to the database provider |
| May the old database be deleted? | **No**, not until it has been looked at and backed up | As above | Nobody |
| Does production depend on Firebase? | No. Its only used part, Hosting, shows three broken pages | Console, live requests, code search | |
| Disable Firebase Hosting now? | Not yet. Do it after the new site is live | [Plan](#retiring-the-old-page) | Owner, later |
| Delete the Firebase project? | No. It costs nothing, and phone push may need it | Spark plan | Nobody |
| Address | `https://growai-app.onrender.com` everywhere | `render.yaml` and tests | |
| Contact address | None shown. Help in the app is used | No mailbox was given | Owner names a mailbox |
| Deploy? | Not approved. About $35 a month | `render.yaml` | Owner |
| Ready for the app stores? | **No** | [Blockers](#blockers) | Owner |

## The database behind Vercel

| Asked | Found |
|---|---|
| Provider | Not confirmed. Old documentation names Supabase; the address itself is a secret and was not opened |
| Environments | `DATABASE_URL` and `DIRECT_URL` were set on 16 July 2026, once for Production **and** Preview. Both would write to the same database |
| Reachable | Not tested: that needs the secret |
| Data, tables, counts, real users | Unknown |
| Did the website ever write to it? | No sign of it. All 17 deployments from 16 July to 28 December failed, and the address answers "deployment not found". Data could still come from someone running the old app on a computer, or from another project sharing the database |
| Backups | Unknown. They depend on the provider and plan |
| Works with the new version? | Yes, by design. The old schema equals the first migration, `0_init` (11 tables). Later migrations delete no table and no row. A test upgrades an old database with data in it |

**Needed to finish:** the owner signs in to the provider. Its table list shows names and approximate counts without opening a row, and its backup page shows what can be restored.

**Recommendation**

1. Treat it as holding real data until someone has looked.
2. Do not delete, pause or reuse it. Free databases at some providers are paused or removed when idle, so look soon.
3. The new Render database starts empty and does not touch it.
4. If it holds data: take a full `pg_dump`, restore it to a **copy**, and rehearse [section 2 of the deployment guide](../DEPLOYMENT.md#2-migrate-the-database) there first.
5. If it is empty, keep it until the new site has run for a month.

## Firebase

Project `growai-saas-app`, free Spark plan.

| Service | State |
|---|---|
| Hosting | On. One release, 16 November 2026. Only the two default addresses, no custom domain |
| Authentication | Never set up |
| Storage | Never set up |
| Firestore | Could not be checked: the page did not load |
| Registered apps | None. Neither the old nor the new phone app uses Firebase |

**What it serves.** `/`, `/pricing` and `/login` answer. Their scripts are missing (404), so nobody can sign in. There are no privacy or terms pages. It also hands out compiled server files of the old version; an earlier check found no keys in them.

**Who refers to it.** On this branch, only documents that warn about it. On `main`, the old deployment guide (Google sign-in and Stripe addresses), the old phone README, and default page addresses.

**Traffic.** 897 KB between 21 and 27 December. The console does not say whether that was people, robots or our own checks.

**If Hosting is disabled:** those three pages and any link to them stop. Nothing in the new version changes.

**Could not be checked:** whether the Google sign-in client or a Stripe webhook still lists the old address.

### Retiring the old page

Not carried out. `firebase hosting:disable` was not run by this audit.

1. Wait until the new site is live and checked.
2. Look for `growai-saas-app` in Google Cloud (sign-in client) and in Stripe (webhooks). Move what is used.
3. Publish a small release that redirects every address to the new site. This also removes the old compiled files.
4. After a month without visits that matter, disable **Hosting only**. Keep the project.
5. To go back, publish again, or roll back to the earlier release in the console.

## Address, sign-in and contact

| Item | Result |
|---|---|
| `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL` | Both the launch address in `render.yaml`. A test fails if they differ |
| Canonical links, sitemap, robots | Follow the same setting. Every page now names its canonical address |
| Cookies | Secure `__Host-` and `__Secure-` cookies when the address is `https`. CI checks it on the built image |
| Google redirect to register | `https://growai-app.onrender.com/api/auth/callback/google` |
| Social redirects | `https://growai-app.onrender.com/api/v1/social/callback/<platform>` |
| Stripe webhook | `https://growai-app.onrender.com/api/webhooks/stripe` |
| On Vercel | `NEXTAUTH_URL` is still invalid there. Left alone, because Vercel is no longer the plan |

If Render gives another address because the name is taken, two lines in `render.yaml` and the registrations above change.

## What is not built

| Feature | In the original brief? | Class | State |
|---|---|---|---|
| Browser alerts | Yes, "push notifications where configured" | Required, possible now | **Built in this round** |
| Push to the phone apps | Yes, the same line | Needs Firebase Cloud Messaging and Apple keys | Not built. The phone makes its own reminders |
| Video on Instagram, Facebook Pages, Threads | Yes | Built now; public use needs Meta's review | **Built in this round**, tested against simulated answers only |
| Video on YouTube, TikTok | Yes | Needs each platform's audit. Until then TikTok keeps posts private | Reminder with the finished post |
| Video on LinkedIn, X, Reddit | Yes | Needs further access or paid use | Reminder |
| Direct messages (Messenger, Instagram) | Yes, "messages through official APIs" | Needs Meta's review of the messaging permissions; replies only within 24 hours | Not built |
| Direct messages elsewhere | As above | Would need access and rules agreed with each platform. Not looked into one by one | Not built |
| Buying adverts | No | Optional later. It spends money and needs advertising accounts | Not built |
| Other languages | No | Optional later | Not built |

## Security review

An independent read of the code found no way from one workspace into another. It found seven defects, all fixed with tests:

| Found | Now |
|---|---|
| A crafted sign-in link could lead to another site | Addresses are read as a browser reads them, and only paths on this site are accepted |
| Unfinished uploads escaped the storage limit, and some were never deleted | Five at a time for each person, and every one is cleaned up |
| A suspended customer's public pages, links and automations kept working | All stop with the suspension |
| Many large uploads at once could exhaust the server's memory | 4 MB a request, two files joined at a time. Not measured under load |
| Someone could register another person's address and lock them out with two-step sign-in | A reset by the real owner removes it |
| A post could change between reading and approving | The approval is refused and the post is shown again |
| Anyone could resubscribe a contact who had unsubscribed | An unsubscribe stays |

**Still open:** clients who review content can also read its earlier versions. That may be what you want; it is a decision, not a defect. The review did not cover the phone app's code or a running server, and it is no substitute for an outside penetration test.

**Tests that failed at times:** the guided tour (a real defect, fixed), the large upload (failed twice before the test was changed; the cause is not proven) and the new browser alert test (the test browser refused notifications; CI now uses the full Chromium). Results are in the [completion matrix](COMPLETION_MATRIX.md#evidence).

## Pictures

All 107 of 29 December were looked at. They were retaken on 30 December with one more, of the notification settings: 108 now. Every one is the running software with entries named "Example". 66 are the web app in a browser, 21 an Android emulator, 21 an iPhone simulator. **None is from a physical phone.** The [index](system-snapshots/README.md) now gives origin and records for each.

## Blockers

| Blocker | Stops | Who |
|---|---|---|
| Sign-in at the old database's provider | Knowing whether there is data to keep | Owner |
| Approval of about $35 a month, and a storage bucket | Going live | Owner |
| A support mailbox | Legal pages, store listings | Owner |
| Keys and reviews at OpenAI, Stripe, Resend, Google, Meta, TikTok and others | Every live provider check | Owner, then each provider |
| Apple and Google Play accounts, a permanent app identifier, signing keys | Store builds | Owner |
| Physical Android and iPhone tests | Store readiness | Owner, or a tester |
| Legal review of terms and privacy | Launch | A lawyer |

## Next safe step

Sign in to the database provider so that the first unknown can be closed. It is free, changes nothing, and decides whether the launch is a fresh start or a move of existing data.
