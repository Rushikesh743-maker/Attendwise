# AttendWise — Multi-User Setup & Deployment Guide

AttendWise is a friendly, offline-capable college attendance companion powered by React, TypeScript, Dexie (IndexedDB), and Supabase (Authentication + PostgreSQL with Row Level Security).

## 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor** in your Supabase Dashboard.
3. Copy the entire contents of `supabase/schema.sql` and run it. This creates all 10 tables, indexes, Row Level Security (`auth.uid()`) policies, username availability helper, profile trigger, and self-service account deletion RPC.

## 2. Configure Authentication Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL**: Your deployed production URL (e.g., `https://attendwise.vercel.app`)
- **Redirect URLs**: Add:
  - `https://attendwise.vercel.app/login`
  - `https://attendwise.vercel.app/reset-password`
  - `http://localhost:5173/login` (for local development)
  - `http://localhost:5173/reset-password` (for local development)

## 3. Environment Variables

Copy `.env.example` to `.env` (never commit `.env`):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key
```

> **Security note:** Only use the Supabase publishable/anon key in the frontend. Never expose the `service_role` key.

## 4. Run Locally & Deploy

```bash
npm install
npm run dev
```

For production deployment on Vercel or Netlify:
- `vercel.json` and `public/_redirects` are already configured so SPA routes (`/login`, `/attendance`, `/bunk-planner`, `/reset-password`, etc.) work on page refresh.
- Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to your hosting provider's Environment Variables.
- Run `npm run build` as the build command and `dist` as the output directory.
