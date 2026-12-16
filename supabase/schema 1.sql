-- Dagi Modeling & Body Building: initial student/course schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data->>'full_name',''),
    nullif(new.raw_user_meta_data->>'phone','')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  description text,
  category text not null check (category in ('modeling','bodybuilding')),
  price_etb integer not null check (price_etb >= 0),
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','pending_review','active','rejected')),
  created_at timestamptz not null default now(),
  unique(student_id, course_id)
);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.course_enrollments enable row level security;

drop policy if exists "Students can read own profile" on public.profiles;
create policy "Students can read own profile" on public.profiles
for select to authenticated using (auth.uid() = id);
-- Deliberately no client-side role update policy. Promote the first admin manually in SQL editor.

drop policy if exists "Published courses are readable" on public.courses;
create policy "Published courses are readable" on public.courses
for select to anon, authenticated using (is_published = true);

drop policy if exists "Students read own enrollments" on public.course_enrollments;
create policy "Students read own enrollments" on public.course_enrollments
for select to authenticated using (student_id = auth.uid());

drop policy if exists "Students request their own enrollment" on public.course_enrollments;
create policy "Students request their own enrollment" on public.course_enrollments
for insert to authenticated with check (
  student_id = auth.uid() and status = 'awaiting_payment'
);

drop policy if exists "Students cannot modify enrollment status" on public.course_enrollments;
create policy "Students cannot modify enrollment status" on public.course_enrollments
for update to authenticated using (false);

-- Admin-only management policies (the Admin UI is part of the next development batch).
drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles
for select to authenticated using (
  exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'admin')
);

drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses" on public.courses
for all to authenticated using (
  exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'admin')
) with check (
  exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'admin')
);

drop policy if exists "Admins review enrollments" on public.course_enrollments;
create policy "Admins review enrollments" on public.course_enrollments
for update to authenticated using (
  exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'admin')
) with check (
  exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'admin')
);

insert into public.courses (title,description,category,price_etb,sort_order) values
('ራንዌይ ዎክ እና አቋም','የሞዴሊንግ ኮርስ።','modeling',2500,1),
('ፖዚንግ እና ካሜራ','ለፎቶ እና ቪዲዮ የፖዚንግ ስልጠና።','modeling',2800,2),
('ፖርትፎሊዮ እና የሞዴሊንግ ቢዝነስ','ፖርትፎሊዮ እና የሞዴሊንግ ቢዝነስ ኮርስ።','modeling',3000,3),
('ቦዲ ቢውልዲንግ ለጀማሪዎች','ከጀማሪ የሚጀምር የቦዲ ቢውልዲንግ ኮርስ።','bodybuilding',2500,4),
('ጡንቻ ግንባታ ፕሮ','የጡንቻ ግንባታ የላቀ ስልጠና።','bodybuilding',3500,5),
('ሴቶች — ጥንካሬ እና ቅርጽ','ለሴቶች የተዘጋጀ የጥንካሬ ስልጠና።','bodybuilding',2500,6)
on conflict (title) do nothing;

-- After you create the first account, run this once with its email:
-- update public.profiles set role='admin'
-- where id=(select id from auth.users where email='YOUR_ADMIN_EMAIL');
