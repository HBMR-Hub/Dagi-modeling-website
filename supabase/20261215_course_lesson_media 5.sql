-- Dagi training preview and lesson video media.
-- Run once after the course/lesson management migration.

alter table public.courses
  add column if not exists preview_video_path text;

alter table public.course_lessons
  add column if not exists video_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dagi-course-videos', 'dagi-course-videos', false, 524288000,
        array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set
  public = false,
  file_size_limit = 524288000,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Dagi admins manage course videos" on storage.objects;
create policy "Dagi admins manage course videos"
on storage.objects for all to authenticated
using (bucket_id = 'dagi-course-videos' and public.dagi_is_admin())
with check (bucket_id = 'dagi-course-videos' and public.dagi_is_admin());

drop policy if exists "Published course previews are readable" on storage.objects;
create policy "Published course previews are readable"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'dagi-course-videos'
  and name like 'course/%/preview-%'
  and exists (
    select 1 from public.courses c
    where c.preview_video_path = storage.objects.name
      and c.is_published = true and c.is_archived = false
  )
);
