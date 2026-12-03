-- PlaceTrack Phase 19: Defense-in-Depth RLS Security Hardening
-- Additive, non-destructive policy tightening for relational ownership checks.

-- Ensure interview round updates cannot re-link a round to another user's application
drop policy if exists "interview_rounds_update_own" on public.interview_rounds;
create policy "interview_rounds_update_own" on public.interview_rounds
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.applications a
      where a.id = application_id and a.user_id = auth.uid()
    )
  );

-- Ensure applications cannot link a foreign user's resume_id on insert or update
drop policy if exists "applications_insert_own" on public.applications;
create policy "applications_insert_own" on public.applications
  for insert
  with check (
    auth.uid() = user_id
    and (
      resume_id is null
      or exists (
        select 1 from public.resumes r
        where r.id = resume_id and r.user_id = auth.uid()
      )
    )
  );

drop policy if exists "applications_update_own" on public.applications;
create policy "applications_update_own" on public.applications
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      resume_id is null
      or exists (
        select 1 from public.resumes r
        where r.id = resume_id and r.user_id = auth.uid()
      )
    )
  );
