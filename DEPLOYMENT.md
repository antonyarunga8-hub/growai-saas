# GrowAI – Production Deployment Guide 🚀

This document covers end-to-end deployment instructions for both the **Next.js Web SaaS** and the **Flutter Mobile Application**.

---

## 🌐 1. Next.js Web SaaS Deployment

### Option A: Firebase Hosting (Recommended for Firebase)

GrowAI is pre-configured with `firebase.json` and `.firebaserc` targeting project `growai-saas-app`.

#### Step 1: Enable Firebase Hosting in Console
1. Visit the [Firebase Console](https://console.firebase.google.com/project/growai-saas-app/hosting).
2. Click **Get Started** and complete the quick setup wizard.
3. Because GrowAI uses dynamic API routes (OpenAI GPT-4o, Stripe, NextAuth), upgrade your Firebase project to the **Blaze (Pay-as-you-go)** plan to allow Cloud Functions to make outbound network calls. (The Blaze plan has a generous free tier: 2M invocations/month).

#### Step 2: Configure Environment Secrets
Set your production environment variables in Google Cloud Secret Manager or Firebase Functions config:
```bash
firebase functions:secrets:set DATABASE_URL
firebase functions:secrets:set NEXTAUTH_SECRET
firebase functions:secrets:set OPENAI_API_KEY
firebase functions:secrets:set STRIPE_SECRET_KEY
```

#### Step 3: Deploy
```bash
npm run build
firebase deploy --only hosting
```
Live URL: **`https://growai-saas-app.web.app`**

---

### Option B: Node.js / Docker / Cloud Run / VPS

For deploying to any Docker or VPS (AWS, DigitalOcean, Google Cloud Run):

#### Dockerfile:
```dockerfile
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --only=production
RUN npx prisma generate

COPY . .
RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
```

```bash
docker build -t growai-saas .
docker run -p 3000:3000 --env-file .env growai-saas
```

---

## 🗄️ 2. Database Migration (Prisma + PostgreSQL)

GrowAI uses Prisma ORM with PostgreSQL (e.g. Supabase, Neon, AWS RDS).

1. Set your `DATABASE_URL` and `DIRECT_URL` in `.env`.
2. Push the schema to your production database:
```bash
npx prisma db push
```
3. Generate the typed client:
```bash
npx prisma generate
```

---

## 💳 3. Stripe Production Setup

1. In [Stripe Dashboard](https://dashboard.stripe.com/):
   - Create your **Pro** product ($19/mo) and copy the Price ID (`price_...`).
   - Create your **Agency** product ($49/mo) and copy the Price ID (`price_...`).
2. Set the IDs in `.env`:
   - `STRIPE_PRO_PRICE_ID="price_..."`
   - `STRIPE_AGENCY_PRICE_ID="price_..."`
3. Configure the webhook endpoint:
   - URL: `https://growai-saas-app.web.app/api/webhooks/stripe`
   - Events:
     - `checkout.session.completed`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
   - Copy the webhook secret into `STRIPE_WEBHOOK_SECRET`.

---

## 🔐 4. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Under **Authorized redirect URIs**, add:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://growai-saas-app.web.app/api/auth/callback/google`
3. Fill `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.

---

## 📱 5. Flutter Mobile App Deployment (`growai_app/`)

### Android Release Build (APK / AAB)

1. Open `growai_app/`:
```bash
cd growai_app
```

2. Generate release app bundle for Google Play Store:
```bash
flutter build appbundle --release
```
The resulting `.aab` file will be located at `build/app/outputs/bundle/release/app-release.aab`.

3. Or generate a standalone APK for direct installation:
```bash
flutter build apk --release
```
The resulting `.apk` file will be located at `build/app/outputs/flutter-apk/app-release.apk`.

---

### iOS Release Build (IPA)

1. Connect to macOS with Xcode installed.
2. In `growai_app/ios/`, configure your Apple Developer Team & Signing Certificate.
3. Build the archive:
```bash
flutter build ipa --release
```
4. Distribute to Apple App Store or TestFlight via Xcode Organizer.

---

## ✅ 6. Production Health Checklist

- [ ] All database tables migrated (`User`, `Caption`, `Idea`, `BioPage`, `Link`, `GrowthPlan`, `ScheduledPost`, `ReplyTemplate`).
- [ ] Google OAuth production redirect URI registered and working.
- [ ] Stripe live keys and Webhook secret verified.
- [ ] Legal compliance links verified (`/terms` and `/privacy`).
- [ ] Robots.txt and Sitemap.xml accessible at `/robots.txt` and `/sitemap.xml`.
- [ ] CI pipeline (`.github/workflows/ci.yml`) passing on all commits.
