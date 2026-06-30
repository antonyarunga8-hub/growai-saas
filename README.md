# GrowAI 🚀

An AI-powered SaaS platform for social media creators — caption generation, content ideas, link-in-bio monetization, and analytics.

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 14 (App Router), Tailwind CSS |
| Backend | Next.js API Routes |
| Database | PostgreSQL + Prisma ORM |
| Auth | NextAuth.js + Google OAuth |
| AI | OpenAI GPT-4o |
| Payments | Stripe |
| Hosting | Vercel + Supabase |

## Features

- 🤖 AI Caption Generator (hook + caption + hashtags)
- 💡 Content Ideas Engine (10 ideas per batch)
- 🔗 Link-in-Bio Monetization Page (`/u/username`)
- 📊 Analytics Dashboard
- 💳 Freemium model with Stripe billing (Free / Pro $19 / Agency $49)
- 🔐 Google OAuth via NextAuth

## Quick Setup

```bash
# Install dependencies
npm install

# Copy env file and fill in values
cp .env.example .env

# Push database schema (after filling DATABASE_URL)
npx prisma db push

# Run locally
npm run dev
```

## Deploy to Vercel

1. Push this repo to GitHub
2. Import in Vercel dashboard
3. Add all env vars from `.env.example`
4. Vercel build command is already set in `vercel.json`: `npx prisma generate && next build`

## Stripe Webhook

After deploying, add webhook in Stripe Dashboard:
- URL: `https://your-domain.vercel.app/api/webhooks/stripe`
- Events: `checkout.session.completed`, `customer.subscription.deleted`, `customer.subscription.updated`

## Author

Antony Arunga — Full Stack Developer & AI Engineer
