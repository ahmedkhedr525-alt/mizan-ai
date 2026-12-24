# Mizan AI (ميزان AI) — AI Business, Strategy & Financial Co-pilot

Production-ready, bilingual (AR/EN with full RTL/LTR), multi-platform FinTech & Strategy OS built on a **Turborepo + pnpm** monorepo.

## Architecture

```text
mizan-ai/
├── apps/
│   ├── web/                  # Next.js 15 App Router, Tailwind CSS v4, Recharts, 15 REST/Webhook APIs
│   └── mobile/               # Expo SDK 52+ (Android-First APK/AAB, iOS-Ready), SQLite Offline Queue
├── packages/
│   ├── db/                   # Prisma ORM + PostgreSQL (Supabase), RLS policies, Seeds, AES-256 Crypto
│   ├── core/                 # Types, Zod Schemas, Deterministic Finance Engine, FX, Billing, AR/EN i18n
│   ├── ai/                   # Provider-agnostic AIProvider, Gemini (@google/genai), CustomLLM, FineTuningLogger
│   ├── connectors/           # ERP (Odoo/QB/Xero/Zoho/Daftra/Wafeq), Commerce (Shopify/Woo/Salla/Zid), WhatsApp, Reconciliation
│   └── export/               # Server-side PDF (pdf-lib), DOCX (docx), UTF-8 BOM CSV, Markdown
├── turbo.json
├── pnpm-workspace.yaml
└── .env.example
```

## 1. Local Development Setup

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Configure environment variables
cp .env.example .env
cp .env.example apps/web/.env.local

# 3. Generate Prisma Client, push schema to PostgreSQL, apply Supabase RLS, and seed all 3 modes
pnpm db:generate
pnpm db:push
psql "$DIRECT_URL" -f packages/db/prisma/rls-policies.sql
pnpm db:seed

# 4. Run unit tests (Financial Engine + Reconciliation/Deduplication)
pnpm test

# 5. Start Next.js 15 Web App (http://localhost:3000)
pnpm --filter @mizan/web dev
```

## 2. Deploy Web Application to Vercel

```bash
# Install Vercel CLI if needed
npm i -g vercel

# From repo root, deploy apps/web (configure Root Directory = apps/web in Vercel Project Settings)
vercel --prod
```

Configure all environment variables from `.env.example` in Vercel Project Settings, and set the build command to:
`cd ../.. && pnpm --filter @mizan/db db:generate && pnpm --filter @mizan/web build`

## 3. Build Android APK & Google Play AAB via EAS (Android-First, iOS-Ready)

```bash
# Install EAS CLI and log in to Expo
npm i -g eas-cli
eas login

# Initialize EAS project ID inside apps/mobile
cd apps/mobile
eas project:init

# Build installable Android APK for testing / direct distribution
pnpm --filter @mizan/mobile build:android:apk
# Equivalent: eas build --platform android --profile preview

# Build production Android App Bundle (AAB) for Google Play Store
pnpm --filter @mizan/mobile build:android:aab
# Equivalent: eas build --platform android --profile production

# Build iOS IPA when ready for App Store
eas build --platform ios --profile production
```
