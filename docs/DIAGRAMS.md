# Diagrams

Drawn from the code as it is. Words are in [ARCHITECTURE.md](ARCHITECTURE.md). Dashed lines need an account at an outside provider and have only been tried against simulated answers.

## System

```mermaid
flowchart LR
  B["Web app in a browser"] -- "cookie" --> API
  P["Phone app, Flutter"] -- "token" --> API
  K["Customer's software"] -- "API key" --> API
  V["Visitors of public pages"] --> API
  subgraph Server
    API["Next.js: pages and /api/v1"]
    W["Worker: scheduled and queued jobs"]
  end
  API --> DB[("PostgreSQL: records, job queue, rate limits")]
  W --> DB
  API --> F[("Files: folder or S3 bucket")]
  API -. "AI requests" .-> AI["OpenAI"]
  W -. "AI assignments" .-> AI
  API -. "payments" .-> ST["Stripe"]
  W -. "email" .-> RE["Resend"]
  W -. "posts, figures, comments" .-> SO["Social platforms"]
  W -- "browser alerts" --> BR["Browser makers' push services"]
```

## Application structure

The phone app holds no business rules. Both apps draw CRM and CMS screens from the same definitions.

```mermaid
flowchart TB
  D["resources/definitions.ts: each record described once"] --> S["Validation"]
  D --> E["API: list, search, edit, versions, CSV"]
  D --> WU["Web tables, boards and forms"]
  D -- "GET /api/v1/schema" --> PU["Phone lists and forms"]
  R["src/app/api/v1: thin routes"] --> L["src/lib: business rules"]
  E --> L
  L --> PR["Prisma"] --> DB[("PostgreSQL")]
```

## Sign-in and access

```mermaid
sequenceDiagram
  actor U as Person
  participant A as App
  participant S as Server
  participant D as PostgreSQL
  U->>A: Email and password
  A->>S: Sign in
  S->>S: Count tries, compare scrypt hash
  opt Two-step sign-in is on
    S-->>A: Code needed
    U->>A: Code from the authenticator app
    A->>S: Sign in with the code
  end
  alt Browser
    S-->>A: Signed cookie, up to 30 days
  else Phone
    S-->>A: Access token for 1 hour, refresh token that works once
  end
  A->>S: Any request
  S->>D: User, session version, membership of the workspace
  S->>S: Role, rate limit, validation
  S->>D: Query limited to the workspace
  S-->>A: Answer, or "not found" for another workspace's record
```

## CRM, CMS and campaigns

The main records only. The full schema is in `prisma/schema.prisma`.

```mermaid
erDiagram
  WORKSPACE ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : "holds a role in"
  WORKSPACE ||--o{ CONTACT : owns
  WORKSPACE ||--o{ CAMPAIGN : owns
  WORKSPACE ||--o{ CONTENT_ITEM : owns
  CONTACT |o--o{ DEAL : "is in"
  CONTACT |o--o{ ACTIVITY : "has history"
  CONTACT |o--o{ TASK : "has follow-ups"
  CONTACT |o--o{ ORDER : places
  CAMPAIGN |o--o{ DEAL : groups
  CAMPAIGN |o--o{ TASK : plans
  CAMPAIGN |o--o{ LANDING_PAGE : "has public pages"
  CAMPAIGN |o--o{ CONTENT_ITEM : uses
  CAMPAIGN |o--o{ SCHEDULED_POST : schedules
  CONTENT_ITEM ||--o{ CONTENT_VERSION : keeps
  CONTENT_ITEM ||--o{ CONTENT_REVIEW : "is reviewed in"
  CONTENT_ITEM |o--o{ SCHEDULED_POST : becomes
  SCHEDULED_POST ||--o{ PUBLISH_RESULT : records
```

## Content, from plan to result

```mermaid
flowchart TB
  G["90-day goal, pillars, channels"] --> L["Thirteen weeks of briefs"]
  L --> DR["Draft: written by a person, or proposed by AI"]
  DR --> RV{"Approved?"}
  RV -- "changes asked" --> DR
  RV -- "yes" --> SC["Scheduled post"]
  SC --> H{"Network allows it and an account is connected?"}
  H -. "yes" .-> AU["Worker publishes, at most once"]
  H -- "no" --> RM["Reminder with the finished post; a person posts it"]
  AU --> M["Results collected or typed in"]
  RM --> M
  M --> RE["Weekly and monthly review"] --> L
```

Approval is optional and set per workspace.

## Automations

```mermaid
flowchart TB
  EV["Event: new lead, order, failed post, webhook..."] --> MA{"An enabled automation matches?"}
  MA -- "no" --> N["Nothing"]
  MA -- "yes, once per event" --> AP{"Needs approval?"}
  AP -- "yes" --> WA["Waits for someone who may approve"] --> RU
  AP -- "no" --> RU["Worker runs the steps in order"]
  RU --> ST["Task, notice, tag, stage, AI work, report, webhook, email, wait"]
  ST -- "a step fails" --> RT["Tried again from that step"] --> RU
  ST --> HI["Run history with the result of each step"]
```
