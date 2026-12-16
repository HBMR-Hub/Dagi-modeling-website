-- Dagi follow-up migration: progress targets/consent and student-owned editing.
-- Safe to run after the main Dagi SQL script; existing rows default to private.
alter table public.student_progress
  add column if not exists target_weight_kg numeric(6,2),
  add column if not exists target_waist_cm numeric(6,2),
  add column if not exists target_chest_cm numeric(6,2),
  add column if not exists target_hips_cm numeric(6,2),
  add column if not exists share_with_admin boolean not null default false,
  add column if not exists is_published boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

-- Admin may only read progress records for which the student explicitly opted in.
drop policy if exists "Admin progress read" on public.student_progress;
create policy "Admin reads consented progress" on public.student_progress
  for select to authenticated
  using (public.dagi_is_admin() and share_with_admin = true);

-- Students may edit/delete only their own progress entries. The existing own-row
-- policy remains the authority for select/insert/update/delete on their rows.
drop policy if exists "Student progress own" on public.student_progress;
create policy "Student manages own progress" on public.student_progress
  for all to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- Students can edit their own feedback, but cannot self-publish it.
drop policy if exists "Student feedback edit own" on public.student_feedback;
create policy "Student feedback edit own" on public.student_feedback
  for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and is_published = false);
drop policy if exists "Student feedback delete own" on public.student_feedback;
create policy "Student feedback delete own" on public.student_feedback
  for delete to authenticated
  using (student_id = auth.uid());

-- Students can edit/delete their own messages; coach replies remain admin-only.
drop policy if exists "Student messages edit own" on public.coach_messages;
create policy "Student messages edit own" on public.coach_messages
  for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and coach_reply is null and replied_at is null);
drop policy if exists "Student messages delete own" on public.coach_messages;
create policy "Student messages delete own" on public.coach_messages
  for delete to authenticated
  using (student_id = auth.uid());

-- Prevent students from modifying feedback publication state through their update policy.
-- Admin's existing all-policy still allows moderation and deletion.

-- Admin moderation actions are limited to rows the student explicitly shared.
drop policy if exists "Admin moderates consented progress" on public.student_progress;
create policy "Admin moderates consented progress" on public.student_progress
  for update to authenticated
  using (public.dagi_is_admin() and share_with_admin = true)
  with check (public.dagi_is_admin() and share_with_admin = true);
drop policy if exists "Admin deletes consented progress" on public.student_progress;
create policy "Admin deletes consented progress" on public.student_progress
  for delete to authenticated
  using (public.dagi_is_admin() and share_with_admin = true);
