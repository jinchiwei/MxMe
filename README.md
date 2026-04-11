# MxMe

Personal n-of-1 health trials, powered by you.

## Prerequisites

- [Node.js](https://nodejs.org) 18+ (or Docker)
- A [Supabase](https://supabase.com) account (free tier works)

## 1. Set up Supabase

### Create a project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Wait for the project to finish provisioning.

### Apply the database schema

1. In your project dashboard, open the **SQL Editor**.
2. Paste the contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.

This creates all tables (`profiles`, `studies`, `study_fields`, `entries`, `verdicts`) with the required Row Level Security policies.

### Configure authentication

1. Go to **Authentication → Configuration → Email**.
2. Toggle **"Confirm email"** off.

This is required because MxMe uses username-only sign-in — there are no real email addresses involved.

### Get your API credentials

1. Go to **Settings → API**.
2. Copy the **Project URL** and **Anon / Publishable key**.

## 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Open `.env.local` and fill in your credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

## 3. Run the app

### With Docker (recommended)

```bash
docker compose up
```

Builds the image, mounts source for hot reload, and reads credentials from `.env.local`.

### Without Docker

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
