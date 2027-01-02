# Architecture and developer guide

How GrowAI is built and how to change it. Related: [API](API.md), [operations](OPERATIONS.md), [security](SECURITY.md), [deployment](../DEPLOYMENT.md), [phone app](../growai_app/README.md).

Nothing is deployed. In this repository, words about testing mean:

| Term | Meaning | State on 29 December 2026 |
|---|---|---|
| Locally verified | Run on a developer's computer | Web tests; see the [engineering report](ENGINEERING_REPORT.md) |
| CI verified | Passed in GitHub Actions | Earlier commits passed; see the report for the latest one |
| Provider verified | Tried against the real OpenAI, Stripe, Meta and so on | Nothing |
| Production verified | Tried on the live service | Nothing |

## Local setup

Needs Node.js 22 or newer. The commands are in the [README](../README.md#get-started).

- `npm run dev:db` starts a real PostgreSQL from an npm package on port 54329, with its data in `.data/pg`, and applies migrations.
- `npm run dev` serves the web app and the API. `npm run worker` does everything that is scheduled or queued.
- `.env` needs the "Required" block of [.env.example](../.env.example). Other blocks switch on one feature each. Without them the feature answers `not_configured`.
- `npm run check:env` names missing or malformed settings and never prints values.
- Without email set up, no links arrive. Start the worker with `NODE_ENV=development` set and it prints them instead.
- `npm run admin:grant -- you@example.com` makes the first administrator.

To change the database, edit `prisma/schema.prisma`, run `npx prisma migrate dev --name what_changed` against the local database, and commit the new folder in `prisma/migrations`. Never use `prisma db push` on a database you keep.

## Layout

| Path | Contents |
|---|---|
| `src/app/api/v1` | The API, one `route.ts` per address |
| `src/app/api/{auth,cron,health,hooks,webhooks}` | Sign-in, scheduler for hosts without a worker, health, incoming webhooks, Stripe |
| `src/app/dashboard` | Signed-in pages; most only draw a view from `src/components/views` |
| `src/app/{u,c,docs,go,m}` | Public bio pages, campaign pages, help pages, affiliate links, shared media |
| `src/lib` | Business rules. Routes should stay thin and call these |
| `src/components` | Web interface |
| `prisma` | Schema and migrations |
| `scripts` | Worker, local database, settings check, image test, pictures |
| `tests` | Unit, integration, browser and snapshot tests |
| `growai_app` | Flutter app for Android and iOS |

## The path of a request

```
Browser (cookie) ─┐
Phone (token) ────┼─► route.ts ─► http.ts ─► context.ts ─► src/lib ─► PostgreSQL
API key ──────────┘
```

Every `/api/v1` route is made with `route()` or `publicRoute()` from `src/lib/http.ts`. `route()` does this in order:

1. Refuses cookie-authenticated writes from another site.
2. Finds the user and workspace (`src/lib/context.ts`).
3. Checks staff role, API key restrictions and the permission named by `can`.
4. Counts the request against a rate limit.
5. Validates the body with a Zod schema, then calls the handler.
6. Turns errors into one JSON shape. Unexpected errors are logged with an `id` that the user also sees.

`publicRoute()` has no user, so a rate limit is mandatory.

```ts
export const POST = route({ can: "write", body: z.strictObject({ name: z.string() }) }, async ({ ctx, body }) => {
  // Always filter by ctx.workspace.id
});
```

## Permissions and tenancy

Roles and what they may do are in `src/lib/permissions.ts`:

| Role | review | read | write | approve | manage | owner |
|---|---|---|---|---|---|---|
| Owner | yes | yes | yes | yes | yes | yes |
| Admin | yes | yes | yes | yes | yes | |
| Editor | yes | yes | yes | | | |
| Viewer | yes | yes | | | | |
| Client | yes | | | yes | | |

- A `Membership` row is the only way into a workspace. An explicitly requested workspace the user does not belong to is refused, never swapped for another.
- Plan limits come from the workspace **owner's** plan (`src/lib/plans.ts`).
- Tenant separation is done in code, by filtering on `workspaceId`. There is no PostgreSQL row-level security, so a query without the filter is a data leak. A record in another workspace must answer "not found".
- Platform staff (`SUPPORT`, `SUPER_ADMIN`) are a separate field on the user, checked with the `staff` option.

## Resource engine

`src/lib/resources/definitions.ts` describes each CRM, CMS and planning record once. From it come:

| Derived | Where |
|---|---|
| Validation; unknown and read-only fields are refused | `src/lib/resources/schema.ts` |
| List, search, filter, sort, create, edit, delete, CSV, versions | `src/lib/resources/engine.ts` |
| Endpoints | `src/app/api/v1/r/[resource]` |
| Web tables, boards and forms | `src/components/resource-view.tsx`, `src/components/record-form.tsx` |
| Phone lists and forms, through `GET /api/v1/schema` | `growai_app/lib/screens/records.dart`, `growai_app/lib/forms.dart` |

### Add a resource

1. Add a model with `workspaceId`, a relation to `Workspace` with `onDelete: Cascade`, and an index to `prisma/schema.prisma`. Create the migration.
2. Add an entry to `RESOURCES`: `key` (used in the address), `model` (the Prisma client name), labels, `title`, `search`, `fields` and `empty`. A `select` field named in `board` gives a board. `revisions: true` keeps earlier versions. `clientVisible: true` lets the Client role read it.
3. For a relation, use the `rel()` helper. The engine checks that the target is in the same workspace.
4. Show it by adding a `view()` to `CRM_MODULES`, `CMS_MODULES` or `PLAN_MODULE`.
5. Put special rules in the engine: `check` (validation), `derive` (fields set by the server), `afterWrite` (events).
6. Add it to `exportAccount` in `src/lib/account.ts`, so that people can download it.
7. Run the tests. The isolation test in `tests/integration/platform.test.ts` and the form test in `tests/integration/mobile.test.ts` go through every resource type.

## Jobs and the worker

The queue is the `Job` table; there is no Redis.

| File | Role |
|---|---|
| `src/lib/jobs/queue.ts` | `enqueue`, claiming with `FOR UPDATE SKIP LOCKED`, retry delay from 30 seconds up to an hour, 10 minute lease |
| `src/lib/jobs/scheduler.ts` | `tick()` turns due rows into jobs and cleans up; `drain()` runs jobs |
| `src/lib/jobs/handlers.ts` | One function per job type |
| `scripts/worker.ts` | Calls `tick()` about every 30 seconds and `drain()` in between |
| `src/app/api/cron/tick/route.ts` | The same work for hosts without a worker |

Rules to keep:

- Jobs may run more than once. Use a `dedupeKey` that describes what the job is for.
- Throw `PermanentError` when trying again cannot help. A job that has used its attempts becomes `dead` and appears in the admin console.
- Publishing happens at most once (`src/lib/publishing.ts`). When the platform's answer is unclear, the post is marked failed and a person is asked to look.

To add a type, extend `JobType` in `queue.ts` and `HANDLERS` in `handlers.ts`.

Automations (`src/lib/automation`) listen to events sent with `emitEvent()`. Each event starts a workflow once, and a run continues from its last finished step.

## AI layer

`runAi()` in `src/lib/ai/gateway.ts` is the only path to a language model. It checks the feature switch, a rate limit, the workspace's daily quota and the server's daily budget, then runs moderation, asks for JSON that fits a schema, tries once more if the answer does not fit, and records tokens and estimated cost. Failed runs do not count against the plan.

| File | Role |
|---|---|
| `src/lib/ai/provider.ts` | OpenAI client. Another vendor means implementing `AiProvider` here |
| `src/lib/ai/tools.ts`, `generate.ts` | Studio tools: inputs, instruction and output schema |
| `src/lib/ai/director.ts` | Weekly and monthly plans, stored with the evidence used |
| `src/lib/ai/team.ts` | The eleven roles, their skills, and every action they may propose |
| `src/lib/ai/team-evidence.ts` | Reads the workspace records a skill needs, and the ids it may refer to |
| `src/lib/ai/team-work.ts` | Runs assignments, applies decisions, recovers after a crash |

Text from users and social platforms is sent as marked data, with an instruction not to obey it. That lowers the risk of prompt injection but does not remove it, which is why the approval rule exists.

### The approval rule

- A role can propose only the actions listed for its skill. A proposal changes nothing.
- A person with `write` decides on each proposal. Anything not chosen is declined.
- Actions marked `consequential` in `ACTIONS` also need `approve` and `write`, so only owners and admins can accept them: objectives, creating or changing campaigns, scheduling, replies, deals, and guidelines for the AI.
- A workspace may set a role to `drafts`. Its other proposals are then applied without asking. Consequential ones still wait.
- Approved actions run through the same functions as a person's click, with that person's permissions and limits, and are written to the audit log.
- An action interrupted by a crash is reported as unknown and is not repeated.

New actions that reach people outside the team, commit money or steer other AI work must be marked `consequential: true`.

## 90-day plan

| File | Role |
|---|---|
| `src/lib/quarter.ts` | Thirteen weeks from a Monday, laying out briefs by channel pace and pillar weight, drafts, scheduling, adaptation, weekly and monthly reviews |
| `src/lib/quarter-stage.ts` | A brief's stage, worked out from its draft and posts |

Plans, pillars, channels and briefs are ordinary resources. `/api/v1/quarters` and `/api/v1/briefs/[id]` add the parts that are more than editing.

## Phone app

Flutter, in `growai_app`. It uses the same `/api/v1` and holds no business rules. `lib/api.dart` handles tokens and errors, `lib/session.dart` the signed-in state, `lib/reminders.dart` the optional reminders made on the phone. The `android` and `ios` folders are not in the repository: `tool/platforms.sh` creates them. See the [app README](../growai_app/README.md), [release guide](../growai_app/store/RELEASE.md) and [compatibility](../growai_app/store/COMPATIBILITY.md).

## Tests

| Layer | Run | What it uses |
|---|---|---|
| Types and lint | `npm run typecheck`, `npm run lint` | |
| Unit and integration | `npm test` | Vitest and a new PostgreSQL on port 54330. Network calls are blocked; each test supplies the answers |
| One file | `npx vitest run tests/integration/team.test.ts` | Same |
| Browser | `npm run build && npm run test:e2e` | Playwright against the production build, its own database, the worker and a stand-in for OpenAI. Uses Edge locally, Chromium in CI |
| Images | `bash scripts/try-images.sh`, after building `growai-web` and `growai-worker` | Docker, 512 MB each: a first release from an empty database |
| Phone, logic and widgets | `cd growai_app && flutter analyze && flutter test` | A stand-in server |
| Phone, whole app | `bash scripts/snapshots.sh android` or `ios`, after `npm run build` | An emulator or simulator and a real local server |

Variables read only by tests and tools, set in the shell: `TEST_DATABASE_URL` (an empty database to use instead), `E2E_PORT` (default 3310), `PG_DEBUG=1` (PostgreSQL messages). They do not belong in `.env`.

No load test, penetration test, screen reader test or physical phone test has been done.

## CI

`.github/workflows/ci.yml` runs on pull requests to `main`, and on pushes to `main` and `feat/growai-platform`:

| Job | Does |
|---|---|
| `web` | Prisma check, types, lint, tests, build, `npm audit` for shipped packages, browser tests |
| `images` | Builds both images and runs `scripts/try-images.sh` |
| `mobile` | Analyze, tests, release APK and app bundle signed with a throwaway key, then `tool/check-release.sh` on the result |
| `ios` | Release build without signing, so it cannot be installed |

`.github/workflows/evidence.yml` runs the real web, Android and iOS apps against a real server with example records, and commits the pictures to `docs/system-snapshots`. It starts by hand, or when `docs/system-snapshots/REQUEST` or the workflow changes on `feat/growai-platform`. It uses an Android 15 Pixel 7 emulator and the newest iPhone Pro simulator on the runner. The AI answers in these pictures come from the stand-in. A failed job in either workflow means that platform is not verified for that commit.
