# Trixma Invoicing

A full-stack invoicing platform for freelancers and small businesses. Manage clients, send invoices and estimates, track time and expenses, accept payments, and automate recurring billing — all from a mobile app backed by a typed REST API.

## Repository layout

```
Trixma-Invoicing/
├── trixma-backend/    # NestJS + Prisma + PostgreSQL API
└── trixma-frontend/   # Expo (React Native) app — iOS, Android, Web
```

## Tech stack

**Backend** ([trixma-backend/](trixma-backend/))
- NestJS 10 (TypeScript)
- Prisma 5 + PostgreSQL
- JWT auth with rotating refresh tokens (per-device)
- Passport (JWT + custom strategies)
- PDFKit for invoice/estimate PDFs
- Nodemailer for transactional email + reminders
- `@nestjs/schedule` cron jobs (recurring invoices, overdue sweep, reminders)
- Expo Push for mobile notifications
- HMAC-signed outbound webhooks

**Frontend** ([trixma-frontend/](trixma-frontend/))
- Expo 55 + Expo Router (file-based routing)
- React 19 / React Native 0.83
- React Native Paper (Material Design)
- TanStack Query (server state) + Zustand (client state)
- React Hook Form + Zod (forms & validation)
- Axios API client
- Expo Secure Store, Local Auth (biometrics), Notifications, Image Picker, Sharing

## Features

- **Clients** — contacts, optional client portal login with invite tokens
- **Invoices, estimates, credit notes** — line items, tax, discounts (% or fixed), per-invoice currency override, public share link with opaque token
- **Payments** — partial payments, denormalized balance-due tracking
- **Recurring invoices** — weekly / monthly / quarterly / yearly cadence with template snapshot
- **Reminders** — configurable before-due / after-due rules with email delivery
- **Time entries & expenses** — billable items that can be converted into invoice lines
- **Products catalog** — optional stock tracking and low-stock alerts
- **Reports & exports** — dashboard, reports module, CSV/PDF exports
- **API tokens** — personal access tokens (hashed at rest, last-4 shown for UI)
- **Webhooks** — HMAC-SHA256 signed event deliveries
- **Audit log** — append-only cross-resource trail; per-invoice event history
- **Push notifications** — per-device Expo push tokens

## Getting started

### Prerequisites

- Node.js 20+
- PostgreSQL 14+
- npm
- Expo Go app (for device testing) or an iOS/Android simulator

### Backend setup

```bash
cd trixma-backend
npm install

# Configure environment
cp .env.example .env   # then edit DATABASE_URL, JWT_SECRET, SMTP_*, etc.

# Generate Prisma client and run migrations
npm run prisma:generate
npm run prisma:migrate

# Start in watch mode
npm run start:dev
```

Useful scripts:
- `npm run start:dev` — Nest in watch mode
- `npm run start:prod` — run compiled output from `dist/`
- `npm run build` — Nest production build
- `npm run prisma:studio` — open Prisma Studio
- `npm run lint` / `npm run format`

### Frontend setup

```bash
cd trixma-frontend
npm install

# Point the app at your backend
# (set API base URL in your .env / app config)

npm run start         # Expo dev server
npm run android       # Open on Android device/emulator
npm run ios           # Open on iOS simulator
npm run web           # Open in browser
```

## Backend module overview

Each domain lives under [trixma-backend/src/modules/](trixma-backend/src/modules/):

| Module | Purpose |
|---|---|
| `auth` | Login, signup, JWT issuance, refresh-token rotation |
| `users` | Profile, branding (logo, color), currency, invoice prefix |
| `clients` | Client CRUD + client portal access |
| `invoices` | Invoices, estimates, credit notes, items, events |
| `payments` | Payment recording and balance-due upkeep |
| `recurring` | Recurring invoice templates and cron firing |
| `reminders` | Before/after-due reminder rules |
| `products` | Catalog with optional stock tracking |
| `time-entries` | Billable time logging |
| `expenses` | Billable and non-billable expenses |
| `reports` / `dashboard` | Aggregated metrics |
| `exports` | CSV / PDF generation |
| `mail` | Transactional email (Nodemailer) |
| `push` | Expo push token registration & delivery |
| `webhooks` | Outbound HMAC-signed event hooks |
| `api-tokens` | Personal access tokens |
| `audit` | Append-only audit log |
| `portal` | Client-facing portal API |
| `public` | Unauthenticated public invoice view |
| `uploads` | File upload handling (logos, receipts) |

## Data model

PostgreSQL via Prisma — see [trixma-backend/prisma/schema.prisma](trixma-backend/prisma/schema.prisma) for the full schema. Core entities: `User`, `Client`, `Invoice` (+ `InvoiceItem`, `InvoiceEvent`), `Payment`, `RecurringInvoice`, `ReminderRule`, `Product`, `TimeEntry`, `Expense`, `Webhook`, `ApiToken`, `PushToken`, `RefreshToken`, `AuditLog`.

## Frontend routes

File-based routing under [trixma-frontend/app/](trixma-frontend/app/):

- `(auth)/login`, `(auth)/signup` — public auth screens
- `(app)/onboarding` — first-run setup
- `(app)/(tabs)/dashboard` — KPIs and recent activity
- `(app)/(tabs)/invoices` — invoice list, detail, create/edit
- `(app)/(tabs)/clients` — client list and detail
- `(app)/profile` — account, branding, tokens, webhooks

## Status

Frontend and backend are feature-complete; the project is currently in the testing phase.
