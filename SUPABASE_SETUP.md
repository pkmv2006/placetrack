# PlaceTrack — Supabase Setup Guide

This guide explains how to connect PlaceTrack to Supabase, apply all five database/security migrations (`001`–`005`), configure public frontend environment variables, and verify Row Level Security (RLS), authenticated privileges, and private resume storage.

---

## 1. Configure Public Environment Variables

1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **Project Settings → API** (or **Data API / API Keys**).
3. Copy your **Project URL** and your public client key (**Publishable key** or **anon / public key**).
4. Create a `.env.local` file in the project root (next to `package.json`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
# Configure either your Publishable key or legacy Anon key:
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
# VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

> [!IMPORTANT]
> - `src/lib/supabase.js` supports `VITE_SUPABASE_PUBLISHABLE_KEY` and falls back to `VITE_SUPABASE_ANON_KEY`.
> - **Never** place a `service_role` key, secret key (`sb_secret_*`), or database password in `.env.local`, frontend code, or GitHub Actions build configuration.
> - `.env.local` is ignored by `.gitignore` (`*.local`) and must never be committed.

5. For GitHub Pages CI deployment (`.github/workflows/deploy.yml`), set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (and/or `VITE_SUPABASE_ANON_KEY`) as **GitHub Actions Repository Variables** (`vars.*`), and allow your production URL (`https://<owner>.github.io/<repo>/**`) plus `http://localhost:5173/**` in Supabase **Authentication → URL Configuration**.
6. Restart `npm run dev`. In development mode, the bottom **DEV** status bar should show connected schema status without errors.

---

## 2. Run All Five SQL Migrations (`001`–`005`)

In the Supabase Dashboard, open **SQL Editor → New query** and run these files from `supabase/migrations/` in exact numeric order:

1. `001_initial_schema.sql` — Creates the 8 core tables (`profiles`, `resumes`, `applications`, `interview_rounds`, `calendar_events`, `preparation_topics`, `study_sessions`, `mock_interviews`), `updated_at` triggers, RLS policies, and the private `resumes` Storage bucket + policies.
2. `002_profile_theme_preference.sql` — Adds `theme_preference` (`'light' | 'dark' | 'system'`) to `public.profiles`.
3. `003_local_migration_tracking.sql` — Creates the RLS-protected `migration_mappings` table for idempotent one-time local-to-cloud migration tracking.
4. `004_security_rls_hardening.sql` — Tightens RLS `with check` rules so `applications.resume_id` and `interview_rounds.application_id` updates cannot reference records owned by another user.
5. `005_authenticated_table_grants.sql` — Grants `USAGE` on schema `public` and `SELECT, INSERT, UPDATE, DELETE` on all 9 tables to the `authenticated` role only (not `anon`), working together with existing RLS policies.

---

## 3. Verify Database Structure, RLS, Grants & Private Storage

1. **All 9 Tables in `public`:** Go to **Table Editor** and confirm all 9 tables exist:
   - `profiles` (`id = auth.uid()` ownership)
   - `resumes` (`user_id = auth.uid()`)
   - `applications` (`user_id = auth.uid()`, FK ownership verified on `resume_id`)
   - `interview_rounds` (`user_id = auth.uid()`, FK ownership verified on `application_id`)
   - `calendar_events` (`user_id = auth.uid()`)
   - `preparation_topics` (`user_id = auth.uid()`)
   - `study_sessions` (`user_id = auth.uid()`)
   - `mock_interviews` (`user_id = auth.uid()`)
   - `migration_mappings` (`user_id = auth.uid()`)
2. **Row Level Security & Grants:** Confirm **RLS is enabled** on all 9 tables with owner-only `select`, `insert`, `update`, and `delete` policies, and table privileges from `005` apply strictly to `authenticated` (not `anon`).
3. **Private Resume Storage Bucket:** Go to **Storage → Buckets** and confirm bucket `resumes` exists with **Public: No** (`10 MB` limit, PDF/DOC/DOCX MIME types) and `storage.objects` policies restricting reads, uploads, updates, and deletes for `authenticated` to `<user_id>/<resume_id>/<filename>` (`(storage.foldername(name))[1] = auth.uid()::text`).

---

## 4. Runtime Persistence, Fallback & One-Time Migration

- When authenticated and connected to Supabase, all PlaceTrack modules read/write directly to Postgres and private Storage under RLS; `LocalStorage` and `IndexedDB` remain untouched as offline fallback caches when unauthenticated or unreachable.
- Existing browser-local data is never migrated or deleted automatically; users can inspect a read-only comparison preview or trigger an explicit one-time migration from **Profile & Settings**.
