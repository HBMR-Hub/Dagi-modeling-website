-- Dagi admin course and lesson management.
-- Run once in Supabase SQL Editor after the existing Dagi schema/migrations.

alter table public.courses
  add column if not exists pdf_path text,
  add column if not exists thumbnail_path text,
  add column if not exists is_archived boolean not null default false;

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text,
  price_etb integer not null default 0 check (price_etb >= 0),
  pdf_path text,
  thumbnail_path text,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists course_lessons_course_order_idx
  on public.course_lessons(course_id, sort_order, created_at);

alter table public.course_lessons enable row level security;

drop policy if exists "Published lessons are readable" on public.course_lessons;
create policy "Published lessons are readable" on public.course_lessons
  for select to anon, authenticated
  using (
    is_published = true and is_archived = false and exists (
      select 1 from public.courses c
      where c.id = course_id and c.is_published = true and c.is_archived = false
    )
  );

drop policy if exists "Admins manage course lessons" on public.course_lessons;
create policy "Admins manage course lessons" on public.course_lessons
  for all to authenticated
  using (public.dagi_is_admin())
  with check (public.dagi_is_admin());

-- Keep historical enrollment/payment references intact: the Admin Delete action
-- archives and unpublishes instead of physically deleting a purchased training.

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('dagi-course-files', 'dagi-course-files', false, 31457280, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 31457280, allowed_mime_types = array['application/pdf'];

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('dagi-course-thumbnails', 'dagi-course-thumbnails', true, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Admins manage Dagi course PDFs" on storage.objects;
create policy "Admins manage Dagi course PDFs" on storage.objects
  for all to authenticated
  using (bucket_id = 'dagi-course-files' and public.dagi_is_admin())
  with check (bucket_id = 'dagi-course-files' and public.dagi_is_admin());

drop policy if exists "Public reads Dagi course thumbnails" on storage.objects;
create policy "Public reads Dagi course thumbnails" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'dagi-course-thumbnails');

drop policy if exists "Admins manage Dagi course thumbnails" on storage.objects;
create policy "Admins manage Dagi course thumbnails" on storage.objects
  for all to authenticated
  using (bucket_id = 'dagi-course-thumbnails' and public.dagi_is_admin())
  with check (bucket_id = 'dagi-course-thumbnails' and public.dagi_is_admin());

-- Archived trainings/lessons stay in the database for payment history and can
-- be restored from the Admin manager; they are not visible to students.

drop policy if exists "Published courses are readable" on public.courses;
create policy "Published courses are readable" on public.courses
  for select to anon, authenticated
  using (is_published = true and is_archived = false);
