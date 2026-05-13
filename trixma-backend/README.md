# Trixma Invoice — Backend (Phase 1)

NestJS + PostgreSQL + Prisma + JWT auth.

This is the **Phase 1** scaffold: project skeleton + working auth (signup, login, /me).
Next phases will add Clients CRUD, Invoices CRUD, and PDF generation.

---

## 1. Prerequisites

- **Node.js** 20+ (LTS recommended)
- **PostgreSQL** 14+ running locally
- **npm** (or pnpm/yarn — adjust commands accordingly)

If you don't have Postgres locally, the easiest way:

```bash
# macOS
brew install postgresql@16 && brew services start postgresql@16

# Windows: download installer from postgresql.org

# Or run via Docker (works anywhere):
docker run --name trixma-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
```

---

## 2. Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and edit it
cp .env.example .env
# Open .env and update DATABASE_URL + JWT_SECRET

# 3. Create the database (only if you didn't use Docker above)
createdb trixma

# 4. Run the first migration (creates all tables)
npx prisma migrate dev --name init

# 5. Generate Prisma client (usually automatic, but just to be safe)
npx prisma generate
```

Your `.env` should look like:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/trixma?schema=public"
JWT_SECRET="some-long-random-string-at-least-32-chars-long"
JWT_EXPIRES_IN="7d"
PORT=3000
NODE_ENV=development
```

> **Tip:** Generate a secure JWT_SECRET with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

---

## 3. Run

```bash
npm run start:dev
```

You should see:

```
🚀 Trixma backend running on http://localhost:3000/api/v1
```

---

## 4. Test the auth flow

Use curl, Postman, Insomnia, or any HTTP client.

### Signup

```bash
curl -X POST http://localhost:3000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@trixma.com",
    "password": "password123"
  }'
```

Response:

```json
{
  "user": {
    "id": "uuid-here",
    "name": "Test User",
    "email": "test@trixma.com",
    "createdAt": "2026-..."
  },
  "access_token": "eyJhbGc..."
}
```

### Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@trixma.com",
    "password": "password123"
  }'
```

### Get current user (protected)

Copy the `access_token` from above and use it:

```bash
curl http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

If everything works, you've got a fully functional auth system.

---

## 5. Useful commands

| Command | What it does |
|---|---|
| `npm run start:dev` | Run with hot reload |
| `npm run build` | Build for production |
| `npm run start:prod` | Run the production build |
| `npx prisma studio` | Open visual DB editor at localhost:5555 |
| `npx prisma migrate dev` | Apply schema changes |
| `npx prisma migrate reset` | ⚠️ Wipe DB and re-run all migrations |

---

## 6. Project structure

```
src/
├── main.ts                          # Bootstrap
├── app.module.ts                    # Root module
├── prisma/
│   ├── prisma.module.ts             # Global Prisma module
│   └── prisma.service.ts            # Prisma client wrapper
├── common/
│   └── decorators/
│       └── current-user.decorator.ts  # @CurrentUser() in controllers
└── modules/
    ├── auth/
    │   ├── auth.controller.ts       # POST /signup, /login, GET /me
    │   ├── auth.service.ts          # Business logic
    │   ├── auth.module.ts
    │   ├── dto/
    │   │   ├── signup.dto.ts
    │   │   └── login.dto.ts
    │   └── strategies/
    │       └── jwt.strategy.ts      # Validates Bearer tokens
    └── users/
        ├── users.module.ts
        └── users.service.ts          # User DB operations
```

---

## 7. Next phase

After auth is working end-to-end, the next phase adds:
- `clients` module (CRUD)
- `invoices` module (CRUD with line items in a transaction)
- `dashboard` endpoint (stats)

Once those are done, we'll move to the mobile app.

---

## Troubleshooting

**"Can't reach database server"**
→ Make sure Postgres is running and `DATABASE_URL` in `.env` is correct.

**"prisma: command not found"**
→ Use `npx prisma` instead of `prisma`.

**Migration errors after schema changes**
→ For dev only: `npx prisma migrate reset` will wipe and rebuild.
