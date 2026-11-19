# GrowAI 🚀

> An AI-powered SaaS platform & mobile application for content creators — viral caption generation, content ideas, growth strategy planning, post scheduling, reply templates, link-in-bio monetization, and analytics.

[![CI](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/antonyarunga8-hub/growai-saas/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-95%25-3178C6?style=flat&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat&logo=next.js&logoColor=white)
![Flutter](https://img.shields.io/badge/Flutter-3.0+-02569B?style=flat&logo=flutter&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat&logo=prisma&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?style=flat&logo=stripe&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Hosting-FFCA28?style=flat&logo=firebase&logoColor=black)

---

## 📱 Mobile & Web Apps

- 🌐 **Web SaaS Platform**: Built with Next.js 14 App Router & Tailwind CSS.
- 📱 **Cross-Platform Mobile App**: Built with Flutter inside `growai_app/` for iOS & Android with dark zinc/violet design system.

---

## 🔥 Features (7 Core Creator Tools)

1. ✍️ **AI Caption Generator** — Hook + caption + hashtags via GPT-4o for any niche, tone, and platform.
2. 💡 **Content Ideas Engine** — 10 viral content ideas generated per batch.
3. 📈 **AI Growth Strategy Engine** — Personalized growth milestones, content mix ratios, hashtag strategies, and weekly action plans.
4. 📅 **Content Scheduler** — Plan and schedule social posts across Instagram, TikTok, YouTube, LinkedIn, X, and Facebook.
5. 💬 **AI Reply Templates** — High-converting engagement responses for 8 common creator scenarios.
6. 🔗 **Link-in-Bio Pages** — Custom public monetization profile pages at `/u/username`.
7. 📊 **Analytics Dashboard** — Generation history, metrics, and platform performance.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Web Framework** | Next.js 14 (App Router) |
| **Mobile App** | Flutter 3.0+ |
| **Language** | TypeScript & Dart |
| **Styling** | Tailwind CSS (Web) & Custom Dark Material Theme (Flutter) |
| **Database** | PostgreSQL (Supabase) |
| **ORM** | Prisma |
| **Auth** | NextAuth.js + Google OAuth |
| **AI Integration** | OpenAI GPT-4o |
| **Payments** | Stripe |
| **CI/CD** | GitHub Actions (`.github/workflows/ci.yml`) |
| **Hosting** | Firebase Hosting (`firebase.json`) |

---

## 💳 Pricing Tiers

| Plan | Price | Features |
|------|-------|---------|
| **Free** | $0/mo | 5 captions/day, 5 ideas/day, 2 growth plans/day, 5 scheduled posts, 3 reply templates/day, 1 bio page |
| **Pro** | $19/mo | Unlimited captions, ideas, growth plans, post scheduling, reply templates & full analytics |
| **Agency** | $49/mo | Everything in Pro + 5 team seats, white-label bio pages, API access & priority support |

---

## 🏗️ Project Structure

```
growai-saas/
├── .github/
│   └── workflows/ci.yml       # GitHub Actions CI workflow (lint, test, build)
├── firebase.json              # Firebase Hosting configuration
├── .firebaserc                # Firebase target project mapping (growai-saas-app)
├── DEPLOYMENT.md              # Production deployment guide (Firebase, Docker, Play Store, App Store)
├── prisma/
│   └── schema.prisma          # DB schema: User, Caption, Idea, BioPage, Link, GrowthPlan, ScheduledPost, ReplyTemplate
├── growai_app/                # Flutter Mobile Application
│   ├── README.md              # Mobile documentation
│   ├── pubspec.yaml
│   └── lib/
│       ├── main.dart
│       ├── theme/             # Dark theme tokens (AppColors & AppTheme)
│       ├── models/            # Typed Dart models for all tools
│       ├── services/          # ApiService connecting to Next.js backend
│       └── screens/           # Mobile screens for all 7 tools
├── src/
│   ├── __tests__/             # Automated unit test suite
│   │   ├── plan-limits.test.ts
│   │   ├── pricing.test.ts
│   │   └── utils.test.ts
│   ├── app/
│   │   ├── page.tsx            # Landing page
│   │   ├── login/              # Google OAuth sign-in
│   │   ├── pricing/            # Stripe checkout
│   │   ├── terms/              # Terms of Service compliance page
│   │   ├── privacy/            # Privacy Policy compliance page
│   │   ├── not-found.tsx       # Branded 404 page
│   │   ├── error.tsx           # Client error boundary
│   │   ├── loading.tsx         # Global loading state
│   │   ├── robots.ts           # SEO crawler rules
│   │   ├── sitemap.ts          # Search engine sitemap
│   │   ├── u/[username]/       # Public bio pages
│   │   ├── dashboard/          # Creator dashboard (all 7 tools)
│   │   └── api/                # Next.js API routes (AI, auth, Stripe)
│   ├── components/             # Reusable UI components & Sidebar
│   └── lib/                    # Auth, Prisma, Stripe, OpenAI clients
├── tailwind.config.ts          # Safelisted dynamic color themes
└── next.config.mjs
```

---

## ⚡ Getting Started

### 1. Clone & Install Web Dependencies

```bash
git clone https://github.com/antonyarunga8-hub/growai-saas.git
cd growai-saas
npm install
```

### 2. Environment Variables Setup

```bash
cp .env.example .env
```

Configure `.env`:

```env
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:[PASSWORD]@db.[REF].supabase.co:5432/postgres"

NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="openssl-generated-secret"

GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"

OPENAI_API_KEY="sk-proj-your-key"

STRIPE_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_PRO_PRICE_ID="price_..."
STRIPE_AGENCY_PRICE_ID="price_..."

NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Run Automated Tests

```bash
npm test
```

### 4. Run Web App

```bash
npx prisma db push
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

### 5. Run Flutter Mobile App

```bash
cd growai_app
flutter pub get
flutter run
```

---

## 🚀 Production Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for full instructions on:
- Firebase Hosting deployment
- Database migrations with Prisma
- Stripe live webhook setup
- Google OAuth production domains
- Google Play Store & Apple App Store release builds

---

## 👨‍💻 Author

**Antony Arunga** — Full Stack & Mobile AI Engineer  
GitHub: [@antonyarunga8-hub](https://github.com/antonyarunga8-hub)

---

## 📄 License

MIT
