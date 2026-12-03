-- PlaceTrack Initial Database Schema, RLS Policies, and Private Resume Storage
-- Run this migration in Supabase SQL Editor or via Supabase CLI.

create extension if not exists pgcrypto;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Student Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  college text not null default '',
  degree text not null default '',
  department text not null default '',
  graduation_year text not null default '',
  skills text[] not null default '{}',
  linkedin_url text not null default '',
  github_url text not null default '',
  portfolio_url text not null default '',
  daily_study_goal_minutes integer not null default 120 check (daily_study_goal_minutes >= 0),
  notification_preferences jsonb not null default '{"interviewReminders": true, "deadlineAlerts": true, "dailyPrepNudge": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. Resumes (metadata; binary files live in private Storage bucket 'resumes')
create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  version text not null default 'v1.0',
  target_role text not null default 'General',
  file_name text not null default '',
  file_size bigint not null default 0 check (file_size >= 0),
  mime_type text not null default 'application/pdf',
  storage_path text not null default '',
  uploaded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_resumes_user_uploaded
  on public.resumes (user_id, uploaded_at desc);

drop trigger if exists trg_resumes_updated_at on public.resumes;
create trigger trg_resumes_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

-- 3. Job Applications
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_name text not null,
  company_logo text not null default '',
  job_role text not null,
  job_description text not null default '',
  location text not null default '',
  work_mode text not null default 'Hybrid'
    check (work_mode in ('On-site', 'Hybrid', 'Remote')),
  salary text not null default '',
  application_date date not null default current_date,
  deadline date,
  source text not null default 'Campus Placement',
  job_url text not null default '',
  resume_id uuid references public.resumes(id) on delete set null,
  resume_version text not null default '',
  status text not null default 'Applied'
    check (status in ('Interested', 'Applied', 'Assessment', 'Shortlisted', 'Interview', 'Offer', 'Rejected', 'On Hold', 'Withdrawn')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_applications_user_date
  on public.applications (user_id, application_date desc);

create index if not exists idx_applications_user_status
  on public.applications (user_id, status);

create index if not exists idx_applications_resume_id
  on public.applications (resume_id);

drop trigger if exists trg_applications_updated_at on public.applications;
create trigger trg_applications_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- 4. Dynamic Interview Rounds
create table if not exists public.interview_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  round_order integer not null default 0 check (round_order >= 0),
  round_name text not null,
  round_type text not null default 'Technical Interview'
    check (round_type in (
      'Online Assessment',
      'Aptitude Test',
      'Coding Round',
      'Technical Interview',
      'Managerial Interview',
      'HR Interview',
      'Group Discussion',
      'Final Interview',
      'Custom Round'
    )),
  date_time timestamptz,
  mode text not null default 'Video Call'
    check (mode in ('Video Call', 'In-Person', 'Phone', 'Online Platform')),
  meeting_link text not null default '',
  status text not null default 'Not Scheduled'
    check (status in ('Not Scheduled', 'Scheduled', 'Completed', 'Passed', 'Failed', 'Rescheduled', 'Cancelled')),
  interviewer text not null default '',
  feedback text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_interview_rounds_app_order
  on public.interview_rounds (application_id, round_order);

create index if not exists idx_interview_rounds_user_datetime
  on public.interview_rounds (user_id, date_time);

drop trigger if exists trg_interview_rounds_updated_at on public.interview_rounds;
create trigger trg_interview_rounds_updated_at
  before update on public.interview_rounds
  for each row execute function public.set_updated_at();

-- 5. Calendar Events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  event_type text not null default 'Prep / Study'
    check (event_type in ('Interview', 'Deadline', 'Assessment', 'Prep / Study', 'Career Fair', 'Other')),
  date_time timestamptz not null,
  end_time timestamptz,
  location text not null default '',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_calendar_events_user_datetime
  on public.calendar_events (user_id, date_time);

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- 6. Preparation Topics
create table if not exists public.preparation_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null
    check (category in (
      'Data Structures and Algorithms',
      'Aptitude',
      'Programming Languages',
      'Database Management Systems',
      'Operating Systems',
      'Computer Networks',
      'Software Engineering',
      'Communication Skills',
      'Mock Interviews'
    )),
  title text not null,
  completed boolean not null default false,
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_preparation_topics_user_category
  on public.preparation_topics (user_id, category);

drop trigger if exists trg_preparation_topics_updated_at on public.preparation_topics;
create trigger trg_preparation_topics_updated_at
  before update on public.preparation_topics
  for each row execute function public.set_updated_at();

-- 7. Study Sessions
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null
    check (category in (
      'Data Structures and Algorithms',
      'Aptitude',
      'Programming Languages',
      'Database Management Systems',
      'Operating Systems',
      'Computer Networks',
      'Software Engineering',
      'Communication Skills',
      'Mock Interviews'
    )),
  topic text not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  session_date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_study_sessions_user_date
  on public.study_sessions (user_id, session_date desc);

drop trigger if exists trg_study_sessions_updated_at on public.study_sessions;
create trigger trg_study_sessions_updated_at
  before update on public.study_sessions
  for each row execute function public.set_updated_at();

-- 8. Mock Interviews (for Preparation Tracker mock score logs)
create table if not exists public.mock_interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'Mock Interviews',
  mock_date date not null default current_date,
  score numeric not null default 0 check (score >= 0),
  max_score numeric not null default 100 check (max_score > 0),
  interviewer text not null default '',
  feedback text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mock_interviews_user_date
  on public.mock_interviews (user_id, mock_date desc);

drop trigger if exists trg_mock_interviews_updated_at on public.mock_interviews;
create trigger trg_mock_interviews_updated_at
  before update on public.mock_interviews
  for each row execute function public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.resumes enable row level security;
alter table public.applications enable row level security;
alter table public.interview_rounds enable row level security;
alter table public.calendar_events enable row level security;
alter table public.preparation_topics enable row level security;
alter table public.study_sessions enable row level security;
alter table public.mock_interviews enable row level security;

-- Profiles policies (id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- Resumes policies
drop policy if exists "resumes_select_own" on public.resumes;
create policy "resumes_select_own" on public.resumes
  for select using (auth.uid() = user_id);

drop policy if exists "resumes_insert_own" on public.resumes;
create policy "resumes_insert_own" on public.resumes
  for insert with check (auth.uid() = user_id);

drop policy if exists "resumes_update_own" on public.resumes;
create policy "resumes_update_own" on public.resumes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "resumes_delete_own" on public.resumes;
create policy "resumes_delete_own" on public.resumes
  for delete using (auth.uid() = user_id);

-- Applications policies
drop policy if exists "applications_select_own" on public.applications;
create policy "applications_select_own" on public.applications
  for select using (auth.uid() = user_id);

drop policy if exists "applications_insert_own" on public.applications;
create policy "applications_insert_own" on public.applications
  for insert with check (auth.uid() = user_id);

drop policy if exists "applications_update_own" on public.applications;
create policy "applications_update_own" on public.applications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "applications_delete_own" on public.applications;
create policy "applications_delete_own" on public.applications
  for delete using (auth.uid() = user_id);

-- Interview Rounds policies (verify ownership of both round and parent application)
drop policy if exists "interview_rounds_select_own" on public.interview_rounds;
create policy "interview_rounds_select_own" on public.interview_rounds
  for select using (auth.uid() = user_id);

drop policy if exists "interview_rounds_insert_own" on public.interview_rounds;
create policy "interview_rounds_insert_own" on public.interview_rounds
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.applications a
      where a.id = application_id and a.user_id = auth.uid()
    )
  );

drop policy if exists "interview_rounds_update_own" on public.interview_rounds;
create policy "interview_rounds_update_own" on public.interview_rounds
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "interview_rounds_delete_own" on public.interview_rounds;
create policy "interview_rounds_delete_own" on public.interview_rounds
  for delete using (auth.uid() = user_id);

-- Calendar Events policies
drop policy if exists "calendar_events_select_own" on public.calendar_events;
create policy "calendar_events_select_own" on public.calendar_events
  for select using (auth.uid() = user_id);

drop policy if exists "calendar_events_insert_own" on public.calendar_events;
create policy "calendar_events_insert_own" on public.calendar_events
  for insert with check (auth.uid() = user_id);

drop policy if exists "calendar_events_update_own" on public.calendar_events;
create policy "calendar_events_update_own" on public.calendar_events
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "calendar_events_delete_own" on public.calendar_events;
create policy "calendar_events_delete_own" on public.calendar_events
  for delete using (auth.uid() = user_id);

-- Preparation Topics policies
drop policy if exists "preparation_topics_select_own" on public.preparation_topics;
create policy "preparation_topics_select_own" on public.preparation_topics
  for select using (auth.uid() = user_id);

drop policy if exists "preparation_topics_insert_own" on public.preparation_topics;
create policy "preparation_topics_insert_own" on public.preparation_topics
  for insert with check (auth.uid() = user_id);

drop policy if exists "preparation_topics_update_own" on public.preparation_topics;
create policy "preparation_topics_update_own" on public.preparation_topics
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "preparation_topics_delete_own" on public.preparation_topics;
create policy "preparation_topics_delete_own" on public.preparation_topics
  for delete using (auth.uid() = user_id);

-- Study Sessions policies
drop policy if exists "study_sessions_select_own" on public.study_sessions;
create policy "study_sessions_select_own" on public.study_sessions
  for select using (auth.uid() = user_id);

drop policy if exists "study_sessions_insert_own" on public.study_sessions;
create policy "study_sessions_insert_own" on public.study_sessions
  for insert with check (auth.uid() = user_id);

drop policy if exists "study_sessions_update_own" on public.study_sessions;
create policy "study_sessions_update_own" on public.study_sessions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "study_sessions_delete_own" on public.study_sessions;
create policy "study_sessions_delete_own" on public.study_sessions
  for delete using (auth.uid() = user_id);

-- Mock Interviews policies
drop policy if exists "mock_interviews_select_own" on public.mock_interviews;
create policy "mock_interviews_select_own" on public.mock_interviews
  for select using (auth.uid() = user_id);

drop policy if exists "mock_interviews_insert_own" on public.mock_interviews;
create policy "mock_interviews_insert_own" on public.mock_interviews
  for insert with check (auth.uid() = user_id);

drop policy if exists "mock_interviews_update_own" on public.mock_interviews;
create policy "mock_interviews_update_own" on public.mock_interviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "mock_interviews_delete_own" on public.mock_interviews;
create policy "mock_interviews_delete_own" on public.mock_interviews
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- PRIVATE RESUME STORAGE BUCKET & POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

-- Users may only read/upload/update/delete objects inside their own <user_id>/ folder
drop policy if exists "resume_storage_select_own" on storage.objects;
create policy "resume_storage_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resume_storage_insert_own" on storage.objects;
create policy "resume_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resume_storage_update_own" on storage.objects;
create policy "resume_storage_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resume_storage_delete_own" on storage.objects;
create policy "resume_storage_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
