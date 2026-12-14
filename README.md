# Production REST API

TypeScript, Express, Prisma (SQLite), Zod.

## Setup

```bash
npm install
cp .env.example .env              # then set your own JWT_SECRET
npm run prisma:migrate -- --name init
npm run dev
```

API docs: http://localhost:4000/api/docs

## Creating an admin

Public registration always creates a normal user. To create an admin:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-password' npm run create-admin
```

If the email already exists, that account becomes an admin and its password is reset.

## Checks

```bash
npm run build
npm run lint
npm test
```

Commit the `prisma/migrations` folder that the first migration creates, and use
`npx prisma migrate deploy` in production.
