-- PlaceTrack Phase 17: Add cross-device theme preference to profiles
-- Additive, non-destructive migration.

alter table public.profiles
  add column if not exists theme_preference text not null default 'system'
  check (theme_preference in ('light', 'dark', 'system'));
