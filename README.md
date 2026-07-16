# GrowAI 🚀

> An AI-powered SaaS platform for social media creators — viral caption generation, content ideas, link-in-bio monetization, and analytics.

![TypeScript](https://img.shields.io/badge/TypeScript-95%25-3178C6?style=flat&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat&logo=next.js&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat&logo=prisma&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?style=flat&logo=stripe&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed-Vercel-black?style=flat&logo=vercel&logoColor=white)

---

## Features

- 🤖 **AI Caption Generator** — Hook + caption + hashtags via GPT-4o for any niche, tone, and platform
- 💡 **Content Ideas Engine** — 10 viral content ideas generated per batch
- 🔗 **Link-in-Bio Pages** — Public monetization pages at `/u/username`
- 📊 **Analytics Dashboard** — Caption history, usage stats, platform breakdown
- 💳 **Freemium Billing** — Stripe subscriptions with Free / Pro / Agency tiers
- 🔐 **Google OAuth** — NextAuth.js with Prisma session adapter

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma |
| Auth | NextAuth.js + Google OAuth |
| AI | OpenAI GPT-4o |
| Payments | Stripe |
| Hosting | Vercel |

---

## Pricing

| Plan | Price | Features |
|------|-------|---------|
| Free | $0/mo | 5 captions/day, 5 ideas/day, 1 bio page |
| Pro | $19/mo | Unlimited captions, ideas, analytics |
| Agency | $49/mo | Teams (5 seats), white-label, API access |

---

## Project Structure

```
growai-saas/
├── prisma/
│   └── schema.prisma          # DB schema: User, Caption, Idea, BioPage, Link
├── src/
│   ├── app/
│   │   ├── page.tsx            # Landing page
│   │   ├── login/              # Google OAuth sign-in
│   │   ├── pricing/            # Stripe checkout
│   │   ├── u/[username]/       # Public bio pages
│   │   ├── dashboard/
│   │   │   ├── page.tsx        # Overview + stats
│   │   │   ├── captions/       # AI caption generator
│   │   │   ├── ideas/          # Content ideas
│   │   │   ├── bio/            # Bio page editor
│   │   │   ├── analytics/      # History & usage
│   │   │   └── settings/       # Account + billing
│   │   └── api/
│   │       ├── auth/           # NextAuth handler
│   │       ├── captions/       # GPT-4o caption endpoint
│   │       ├── ideas/          # GPT-4o ideas endpoint
│   │       ├── bio/            # Bio CRUD
│   │       ├── stripe/         # Checkout + billing portal
│   │       └── webhooks/stripe # Subscription lifecycle
│   ├── components/
│   │   ├── sidebar.tsx
│   │   ├── upgrade-banner.tsx
│   │   └── ui/                 # Button, Card, Input, Select, Textarea, Badge
│   ├── lib/
│   │   ├── auth.ts             # NextAuth config
│   │   ├── prisma.ts           # DB client singleton
│   │   ├── openai.ts           # OpenAI client + plan limits
│   │   ├── stripe.ts           # Stripe client + plan config
│   │   └── utils.ts            # cn() helper
│   └── types/
│       └── next-auth.d.ts      # Session type extensions
├── vercel.json                 # Build: prisma generate + next build
├── tailwind.config.ts
├── tsconfig.json
└── next.config.ts
```

---

## Getting Started

### 1. Clone & Install

```bash
git clone https://github.com/antonyarunga8-hub/growai-saas.git
cd growai-saas
npm install
```

### 2. Environment Variables

```bash
cp .env.example .env
```

Fill in all values:

```env
# Database (Supabase)
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres"

# Auth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET=""         # openssl rand -base64 32

# Google OAuth (console.cloud.google.com)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# OpenAI
OPENAI_API_KEY=""

# Stripe
STRIPE_SECRET_KEY=""
STRIPE_PUBLISHABLE_KEY=""
STRIPE_WEBHOOK_SECRET=""
STRIPE_PRO_PRICE_ID=""
STRIPE_AGENCY_PRICE_ID=""

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Push Database Schema

```bash
npx prisma db push
```

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Deploy to Vercel

1. Push repo to GitHub
2. Import project in [Vercel](https://vercel.com)
3. Add all environment variables from `.env`
4. Vercel will auto-run: `npx prisma generate && next build` (set in `vercel.json`)

### Stripe Webhook Setup

After deploying, go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks) and add:

- **URL:** `https://your-domain.vercel.app/api/webhooks/stripe`
- **Events to listen for:**
  - `checkout.session.completed`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`

Copy the webhook signing secret into `STRIPE_WEBHOOK_SECRET`.

---

## Author

**Antony Arunga** — Full Stack Developer & AI Engineer

[![GitHub](https://img.shields.io/badge/GitHub-antonyarunga8--hub-181717?style=flat&logo=github)](https://github.com/antonyarunga8-hub)

---

## License

MIT
