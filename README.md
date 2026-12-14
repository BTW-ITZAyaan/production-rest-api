# Production REST API

TypeScript, Express, Prisma (PostgreSQL), Zod.

## Setup

You need Node.js 18.18+ and a PostgreSQL database.

```bash
npm install
cp .env.example .env              # then set your own JWT_SECRET
docker compose up -d              # local Postgres (or point DATABASE_URL at any Postgres)
npx prisma migrate deploy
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

Tests mock the database, so they need no running Postgres.

## Changing the database schema

```bash
npm run prisma:migrate -- --name describe_the_change
```

Commit the new folder in `prisma/migrations`. Production applies migrations with
`npx prisma migrate deploy`.

## Deploying to Render

1. Push this repo to GitHub.
2. In Render: **New > Blueprint**, pick the repo. `render.yaml` creates the web service and a
   Postgres database, generates a strong `JWT_SECRET`, and wires up `DATABASE_URL`.
3. When the deploy finishes, open `https://<your-service>.onrender.com/api/docs`.
4. Create an admin from the service's **Shell** tab: set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then
   run `npm run create-admin`. (The Shell tab may need a paid instance; otherwise run the script
   locally with `DATABASE_URL` set to the database's external connection string.)

Free instances sleep after 15 minutes of no traffic, and Render's free Postgres expires after
30 days. Use a paid plan for anything long-term.

Set `CORS_ORIGIN` to your frontend's URL once you have one (the default allows any origin).
