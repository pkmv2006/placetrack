-- PlaceTrack Phase 18: Safe One-Time Local Data Migration Tracking & Idempotency
-- Additive, non-destructive migration.

create table if not exists public.migration_mappings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null
    check (entity_type in (
      'profile_settings',
      'resume',
      'application',
      'interview_round',
      'calendar_event',
      'preparation_topic',
      'study_session',
      'mock_interview'
    )),
  local_id text not null,
  cloud_id uuid,
  storage_path text not null default '',
  status text not null default 'migrated'
    check (status in ('migrated', 'failed', 'skipped')),
  error_message text not null default '',
  source_hash text not null default '',
  cloud_updated_at timestamptz,
  last_attempted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, entity_type, local_id)
);

create index if not exists idx_migration_mappings_user_entity
  on public.migration_mappings (user_id, entity_type, status);

drop trigger if exists trg_migration_mappings_updated_at on public.migration_mappings;
create trigger trg_migration_mappings_updated_at
  before update on public.migration_mappings
  for each row execute function public.set_updated_at();

alter table public.migration_mappings enable row level security;

drop policy if exists "migration_mappings_select_own" on public.migration_mappings;
create policy "migration_mappings_select_own" on public.migration_mappings
  for select using (auth.uid() = user_id);

drop policy if exists "migration_mappings_insert_own" on public.migration_mappings;
create policy "migration_mappings_insert_own" on public.migration_mappings
  for insert with check (auth.uid() = user_id);

drop policy if exists "migration_mappings_update_own" on public.migration_mappings;
create policy "migration_mappings_update_own" on public.migration_mappings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "migration_mappings_delete_own" on public.migration_mappings;
create policy "migration_mappings_delete_own" on public.migration_mappings
  for delete using (auth.uid() = user_id);
