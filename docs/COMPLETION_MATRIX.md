# Completion matrix

What is finished, module by module, on 30 December 2026 (pull request 1, merged on 31 December). A module is not called complete when an outside service, a real phone or a person's decision is still missing.

## How to read it

| Word | Meaning |
|---|---|
| Complete and verified | Built, and its main work was run end to end against a real database, by tests or in a browser |
| Implemented but not fully verified | Built, but an important part has only met a stand-in, or has not been run |
| Partially implemented | Some of what was asked for is missing. The gap is named |
| Blocked by external dependency | Needs an account, key, approval or payment from outside |
| Not implemented | Nothing there |

| Evidence | Where it stands |
|---|---|
| Locally verified | The checks under [Evidence](#evidence), on Windows |
| CI verified | The same checks on Linux, and the phone builds. Results are under [Evidence](#evidence) |
| Provider verified | **Nothing.** No request has reached the real OpenAI, Stripe, Resend, Google, S3 or any social network |
| Production verified | **Nothing.** This version is not deployed |

## Web and server

Every module here stores its records in PostgreSQL through migrations, checks the role on the server, and answers "not found" for another workspace's records. That is tested for every record type. Every screen was opened on a desktop and at 375 px, checked for errors, overflow and dead links.

| Module | Status | Run end to end | Still missing or unverified | Phone app |
|---|---|---|---|---|
| Accounts, sign-in, recovery | Complete and verified | Register, sign in, reset, two-step, limits, delete | Reset by real email; Google sign-in | Yes, without Google |
| Workspaces, team, roles | Complete and verified | Invite, accept, seats, limits by role, clients leaving | Ownership cannot be transferred | View only |
| Onboarding and guided tours | Complete and verified | A tour stopped and continued; progress kept | | Yes, as lists of steps |
| Home | Complete and verified | Figures from records, next steps, empty state | | Shorter version |
| 90-day plan | Complete and verified | Strategy, 13 weeks, brief, draft, schedule, measure, review | Scheduling from a brief makes a reminder, not automatic publishing | Yes, no month view or tasks tab |
| Content calendar and approval | Complete and verified | Schedule, drag, approve, send back, repeat, record results | One post goes to one network | Yes, no dragging |
| AI marketing team, 11 roles | Implemented but not fully verified | Assign, review, approve, carry out, decline, fail honestly | Only a stand-in has answered. Quality of real answers is unknown | Yes |
| Studio, director, reply suggestions | Implemented but not fully verified | Generate, store, reuse, quota, budget | As above | Yes |
| CRM: contacts, deals, tasks, segments, orders | Complete and verified | Add, edit, board, history, search, filter, export, import from CSV | Duplicates are recognised by email only and are not merged | Yes, lists instead of boards. Import on the web |
| Influencers and partnerships | Complete and verified | Records, stages, proposals | No discovery of influencers: no permitted source | Yes |
| Campaigns | Complete and verified | Budget, dates, posts, progress from records, public page | Does not run or buy adverts | Yes |
| CMS: content, versions, approval | Complete and verified | Draft, submit, approve the exact version, restore | Two versions cannot be compared on the phone | Yes |
| Templates | Complete and verified | Create, fill in the placeholders, start a draft, restore | | Yes |
| Knowledge | Complete and verified | Write, choose what the AI reads | Long documents are cut at about 8,000 characters in total | Yes |
| Media library | Implemented but not fully verified | Upload up to 25 MB, rights, folders, public link | Real cloud storage untested; tested against a local S3-compatible stand-in | Uploads images only; a video from the library can go in a post |
| Bio page, lead forms, products | Complete and verified | A visitor's lead and order reach the CRM | Payments for products are recorded by hand | Yes |
| Affiliate links | Complete and verified | Redirect and counted clicks | Commission is typed in, not reported by partners | Yes |
| Automations and webhooks | Implemented but not fully verified | Trigger, approve, wait, retry, signed webhooks in and out | Email step untested with a real service; no branches; does not message contacts | Switch and approve only |
| Analytics and objectives | Complete and verified | Manual and CSV figures; empty stays empty, never zero | Figures from networks: see next row | Yes, no CSV |
| Connected social accounts, with video on Instagram, Facebook Pages and Threads | Blocked by external dependency | Connect, publish text, images and video, sync and revoke, against simulated answers | Developer apps and their review at each network | Through the web |
| Inbox | Partially implemented | Read and answer comments, against simulated answers | Comments on three networks only. No direct messages | Yes |
| Competitors | Partially implemented | Notes, public YouTube figures | No trend feed: no permitted source | Yes |
| Reports | Complete and verified | Every type, CSV, printing | | View and create |
| Notifications | Implemented but not fully verified | In the app, by role and choice. Browser alerts: one was delivered by Microsoft's real push service to Edge on Windows | Email untested with a real service; other browsers' services untried; no push to the phone apps | In the app, and reminders made on the phone |
| Plans and billing | Blocked by external dependency | Webhook signature, repeated and late events | Stripe account, prices and a test purchase | Removed on purpose |
| Administration | Complete and verified | Users, switches, announcements, retry, audit | No automatic alerts | Web only |
| Legal pages, export, deletion | Implemented but not fully verified | Export without secrets, deletion | No lawyer has read the texts | Yes |
| Hosting on Render | Blocked by external dependency | Blueprint checked; images started and tried in CI | Account, payment, approval. The address is chosen | |

## What this does not do

Direct messages, push to the phone apps, automatic posting to TikTok and YouTube, advertising purchases, custom domains and languages other than English are **not implemented**. The [pre-launch audit](PRE_LAUNCH_AUDIT.md#what-is-not-built) says why, one by one.

## Evidence

Commit `71da437`, 2 January 2027, with the new logo. Checks, pictures, emulator and simulator runs are all from this commit.

| Check | Where | Result |
|---|---|---|
| Unit and integration, 150 tests, real PostgreSQL | CI | Passed |
| Browser, 17 tests on the production build, one of them for the logo and every icon, every screen on desktop and at 375 px | CI | Passed. The browser alert test failed on two commits of 30 December, because the cut-down test browser denies notifications; CI now uses the full Chromium. It failed once more on 2 January, in one of two runs of the same commit: the test asked for the alert while the browser was still drawing it. It now waits a second first. The large upload test failed twice on 29 December, cause not proven, and has passed in every CI run since it was changed |
| Types, lint, no high-risk known vulnerability in shipped packages | CI | Passed |
| Both Docker images built, started and tried | CI | Passed |
| Flutter analysis and 27 tests, including a small phone with large text and a tablet | CI | Passed |
| Android release APK and app bundle, signed with a throwaway key, inspected | CI | Passed |
| Browser alert through a real push service | Locally, Edge on Windows | Arrived, once, by hand-run test |
| Pictures: 84 of the web, 21 each of the Android and iPhone app | CI | Taken and committed |
| Android emulator: the whole app against a real server | CI | Passed: sign-in, 15 screens, a new contact, a tour, dark mode, sign-out |
| iPhone simulator: the same run | CI | Passed, the same steps |
| iOS release compiled for a real iPhone, unsigned | CI | Passed |
| Physical phones, load, penetration test, screen readers | | **Not done** |

## Final status

| Area | Status | Why |
|---|---|---|
| Android implementation | Implemented but not fully verified | The whole app was run on an emulator. No physical phone has been tried |
| Android release build | Implemented but not fully verified | Built and inspected in CI with a throwaway key. Needs the owner's identifier, upload key and server address |
| iOS implementation | Implemented but not fully verified | The same code. The whole app was run in the simulator. No physical iPhone has been tried |
| iOS release build | Blocked by external dependency | It compiles for a real iPhone in CI, unsigned. No signed build exists: that needs an Apple Developer membership |
| Backend integration | Complete and verified | The phone app uses the same API and records as the web. Tested against a real server |
| CRM and CMS on mobile | Implemented but not fully verified | Built on the same records. A contact was created on the running app; the rest rests on layout and API tests |
| In-app tutorials | Complete and verified | Twelve tours on web and phone. Progress is stored on the server |
| Security tests | Partially implemented | Automated tests for access, isolation, limits, sessions and uploads pass. No outside penetration test |
| Play Store readiness | Blocked by external dependency | Developer account, identifier, key, live server, reviewed legal texts, tests on real phones |
| App Store readiness | Blocked by external dependency | The same, with an Apple membership and signing |
| User documentation | Complete and verified | 22 guides plus architecture, API, operations, security and release guides. Steps were written from the code and the pictures; no new user has tried them |
