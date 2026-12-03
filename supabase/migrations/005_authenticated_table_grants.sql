-- PlaceTrack Phase 21: Authenticated PostgreSQL Table & Schema Grants
-- Additive, idempotent privileges for the `authenticated` role only.
-- Existing Row Level Security (RLS) policies on all tables remain enabled and unchanged.
-- Do NOT grant these table privileges to `anon`.

grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.resumes to authenticated;
grant select, insert, update, delete on table public.applications to authenticated;
grant select, insert, update, delete on table public.interview_rounds to authenticated;
grant select, insert, update, delete on table public.calendar_events to authenticated;
grant select, insert, update, delete on table public.preparation_topics to authenticated;
grant select, insert, update, delete on table public.study_sessions to authenticated;
grant select, insert, update, delete on table public.mock_interviews to authenticated;
grant select, insert, update, delete on table public.migration_mappings to authenticated;
