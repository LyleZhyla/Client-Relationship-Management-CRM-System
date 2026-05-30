# StellarFlow CRM

A Vercel-ready CRM system with a browser UI, serverless API routes, and a Postgres database.

## Deploy To Vercel

1. Push this folder to GitHub.
2. Import the repository in Vercel.
3. Add a Postgres database from the Vercel Marketplace, such as Neon, Supabase, or another Postgres provider.
4. Make sure Vercel provides one of these environment variables:
   - `POSTGRES_URL`
   - `POSTGRES_PRISMA_URL`
   - `DATABASE_URL`
5. Deploy.

The app seeds starter CRM data automatically when the database tables are empty.

## Local Development

Install dependencies:

```powershell
npm install
```

Create a local `.env` file with a Postgres connection string:

```text
POSTGRES_URL=postgres://USER:PASSWORD@HOST:PORT/DATABASE
```

Run Vercel's local dev server:

```powershell
npm run dev
```

## Database Tables

- `leads`
- `clients`
- `deals`
- `tasks`
- `contacts`

The UI reads from `/api/data` and saves records through `/api/records?collection=...`.

## Features

- Create, edit, delete, search, and export CRM data
- Lead management with lead-to-deal conversion
- Client tracking with health scores and ownership
- Sales pipeline with editable stages
- Follow-up monitoring with completion tracking
- Contact directory backed by Postgres
