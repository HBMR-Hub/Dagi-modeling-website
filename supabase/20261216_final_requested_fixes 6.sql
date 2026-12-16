-- Dagi final requested fixes: purchased training visibility, lesson access, gallery.
-- Safe to run once; statements are idempotent.

-- Allow students to read courses they have already purchased, even if Admin unpublishes them.
drop policy if exists "Published courses are readable" on public.courses;
create policy "Published courses are readable" on public.courses
for select to anon, authenticated
using (
  (is_published = true and coalesce(is_archived,false) = false)
  or exists (
    select 1 from public.course_enrollments e
    where e.course_id = courses.id and e.student_id = auth.uid() and e.status = 'active'
  )
);

-- Allow an active enrollee to read the released lessons for their purchased training.
drop policy if exists "Published lessons are readable" on public.course_lessons;
create policy "Published lessons are readable" on public.course_lessons
for select to anon, authenticated
using (
  is_published = true and is_archived = false and exists (
    select 1 from public.courses c
    where c.id = course_id and (
      (c.is_published = true and coalesce(c.is_archived,false) = false)
      or exists (
        select 1 from public.course_enrollments e
        where e.course_id = c.id and e.student_id = auth.uid() and e.status = 'active'
      )
    )
  )
);

-- Private media can be signed only for an active enrollee or Admin.
drop policy if exists "Students read purchased lesson videos" on storage.objects;
create policy "Students read purchased lesson videos" on storage.objects
for select to authenticated
using (
  bucket_id = 'dagi-course-videos'
  and exists (
    select 1 from public.course_lessons l
    join public.course_enrollments e on e.course_id = l.course_id
    where l.video_path = storage.objects.name
      and l.is_published = true and l.is_archived = false
      and e.student_id = auth.uid() and e.status = 'active'
  )
);
drop policy if exists "Students read purchased lesson PDFs" on storage.objects;
create policy "Students read purchased lesson PDFs" on storage.objects
for select to authenticated
using (
  bucket_id = 'dagi-course-files'
  and exists (
    select 1 from public.course_lessons l
    join public.course_enrollments e on e.course_id = l.course_id
    where l.pdf_path = storage.objects.name
      and l.is_published = true and l.is_archived = false
      and e.student_id = auth.uid() and e.status = 'active'
  )
);

-- Admin-managed gallery. Files stay in a private bucket; public API signs only published photos.
create table if not exists public.dagi_gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Dagi Gallery',
  image_path text not null,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.dagi_gallery enable row level security;
drop policy if exists "Public reads published Dagi gallery" on public.dagi_gallery;
create policy "Public reads published Dagi gallery" on public.dagi_gallery
for select to anon, authenticated using (is_published = true);
drop policy if exists "Admins read all Dagi gallery" on public.dagi_gallery;
create policy "Admins read all Dagi gallery" on public.dagi_gallery
for select to authenticated using (public.dagi_is_admin());
drop policy if exists "Admins manage Dagi gallery" on public.dagi_gallery;
create policy "Admins manage Dagi gallery" on public.dagi_gallery
for all to authenticated using (public.dagi_is_admin()) with check (public.dagi_is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('dagi-gallery','dagi-gallery',false,12582912,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=12582912,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Admins manage Dagi gallery files" on storage.objects;
create policy "Admins manage Dagi gallery files" on storage.objects
for all to authenticated using (bucket_id='dagi-gallery' and public.dagi_is_admin())
with check (bucket_id='dagi-gallery' and public.dagi_is_admin());
drop policy if exists "Public reads published Dagi gallery files" on storage.objects;
create policy "Public reads published Dagi gallery files" on storage.objects
for select to anon,authenticated
using (
  bucket_id='dagi-gallery' and exists (
    select 1 from public.dagi_gallery g
    where g.image_path = storage.objects.name and g.is_published = true
  )
);
