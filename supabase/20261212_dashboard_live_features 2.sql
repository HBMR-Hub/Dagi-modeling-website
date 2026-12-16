-- Dagi dashboard + live + coaching + content + payment hardening migration
create extension if not exists pgcrypto;

-- Avoid recursive profiles RLS checks by using a SECURITY DEFINER helper.
create or replace function public.dagi_is_admin()
returns boolean language sql stable security definer
set search_path = public
as $$ select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'); $$;
revoke all on function public.dagi_is_admin() from public;
grant execute on function public.dagi_is_admin() to authenticated;

drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles for select to authenticated
using (id = auth.uid() or public.dagi_is_admin());

create table if not exists public.payment_settings (
 id boolean primary key default true check (id = true),
 telebirr_number text, bank_name text, bank_account_name text, bank_account_number text,
 updated_at timestamptz not null default now()
);
insert into public.payment_settings(id) values(true) on conflict(id) do nothing;
alter table public.payment_settings enable row level security;
drop policy if exists "Payment settings readable" on public.payment_settings;
create policy "Payment settings readable" on public.payment_settings for select to authenticated using(true);
drop policy if exists "Admin manages payment settings" on public.payment_settings;
create policy "Admin manages payment settings" on public.payment_settings for all to authenticated
using(public.dagi_is_admin()) with check(public.dagi_is_admin());

create table if not exists public.course_payments (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 course_id uuid not null references public.courses(id) on delete restrict,
 enrollment_id uuid not null references public.course_enrollments(id) on delete cascade,
 payment_method text not null check(payment_method in ('telebirr','bank_transfer')),
 amount_etb integer not null check(amount_etb >= 0),
 transaction_reference text not null,
 receipt_path text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 admin_note text,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz
);
alter table public.course_payments enable row level security;
drop policy if exists "Students read own payments" on public.course_payments;
create policy "Students read own payments" on public.course_payments for select to authenticated using(student_id=auth.uid());
drop policy if exists "Students create own payments" on public.course_payments;
create policy "Students create own payments" on public.course_payments for insert to authenticated with check(
 student_id=auth.uid() and exists(select 1 from public.course_enrollments e
   where e.id=enrollment_id and e.student_id=auth.uid() and e.course_id=course_id)
);
drop policy if exists "Admins read payments" on public.course_payments;
create policy "Admins read payments" on public.course_payments for select to authenticated using(public.dagi_is_admin());
drop policy if exists "Admins update payments" on public.course_payments;
create policy "Admins update payments" on public.course_payments for update to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

create or replace function public.review_dagi_payment(p_payment_id uuid,p_decision text,p_admin_note text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare v_enrollment uuid;
begin
 if not public.dagi_is_admin() then raise exception 'Admin only'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 select enrollment_id into v_enrollment from public.course_payments where id=p_payment_id and status='pending' for update;
 if v_enrollment is null then raise exception 'Pending payment not found'; end if;
 update public.course_payments set status=p_decision,admin_note=left(coalesce(p_admin_note,''),500),reviewed_at=now() where id=p_payment_id;
 update public.course_enrollments set status=case when p_decision='approved' then 'active' else 'rejected' end where id=v_enrollment;
end $$;
revoke all on function public.review_dagi_payment(uuid,text,text) from public;
grant execute on function public.review_dagi_payment(uuid,text,text) to authenticated;

-- Student applications used by existing /api/applications route.
create table if not exists public.training_applications(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 full_name text not null, phone text not null, track text not null, message text not null default '',
 status text not null default 'new' check(status in ('new','reviewed','accepted','rejected')),
 created_at timestamptz not null default now()
);
alter table public.training_applications enable row level security;
drop policy if exists "Students read own applications" on public.training_applications;
create policy "Students read own applications" on public.training_applications for select to authenticated using(user_id=auth.uid());
drop policy if exists "Students create own applications" on public.training_applications;
create policy "Students create own applications" on public.training_applications for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "Admins manage applications" on public.training_applications;
create policy "Admins manage applications" on public.training_applications for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

-- Student feedback, progress entries and coach conversations.
create table if not exists public.student_feedback(
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 course_id uuid references public.courses(id) on delete set null,
 rating integer not null check(rating between 1 and 5), body text not null check(char_length(body) between 5 and 1500),
 is_published boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.student_progress(
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 recorded_on date not null default current_date, weight_kg numeric(6,2), waist_cm numeric(6,2), chest_cm numeric(6,2),
 hips_cm numeric(6,2), notes text not null default '', photo_path text, created_at timestamptz not null default now()
);
create table if not exists public.coach_messages(
 id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles(id) on delete cascade,
 message_type text not null check(message_type in ('text','audio','video')), body text not null default '',
 file_path text, created_at timestamptz not null default now(), coach_reply text, replied_at timestamptz
);
alter table public.student_feedback enable row level security;
alter table public.student_progress enable row level security;
alter table public.coach_messages enable row level security;
drop policy if exists "Student feedback own read" on public.student_feedback;
create policy "Student feedback own read" on public.student_feedback for select to anon,authenticated using(student_id=auth.uid() or is_published=true);
drop policy if exists "Student feedback create" on public.student_feedback;
create policy "Student feedback create" on public.student_feedback for insert to authenticated with check(student_id=auth.uid() and is_published=false);
drop policy if exists "Admin feedback manage" on public.student_feedback;
create policy "Admin feedback manage" on public.student_feedback for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Student progress own" on public.student_progress;
create policy "Student progress own" on public.student_progress for all to authenticated using(student_id=auth.uid()) with check(student_id=auth.uid());
drop policy if exists "Admin progress read" on public.student_progress;
create policy "Admin progress read" on public.student_progress for select to authenticated using(public.dagi_is_admin());
drop policy if exists "Student messages own" on public.coach_messages;
create policy "Student messages own" on public.coach_messages for select to authenticated using(student_id=auth.uid());
drop policy if exists "Student messages create" on public.coach_messages;
create policy "Student messages create" on public.coach_messages for insert to authenticated with check(student_id=auth.uid());
drop policy if exists "Admin messages manage" on public.coach_messages;
create policy "Admin messages manage" on public.coach_messages for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

-- Live sessions, single-use per student/session access codes and reservations.
create table if not exists public.live_sessions(
 id uuid primary key default gen_random_uuid(), title text not null, track text not null,
 starts_at timestamptz not null, capacity integer not null default 20 check(capacity>0),
 price_etb integer not null default 0 check(price_etb>=0), required_course_id uuid references public.courses(id) on delete set null,
 meeting_url text, is_published boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.live_access_codes(
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.live_sessions(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade, course_id uuid references public.courses(id) on delete set null,
 code_hash text not null, used_at timestamptz, created_at timestamptz not null default now(), unique(session_id,student_id)
);
create table if not exists public.live_bookings(
 id uuid primary key default gen_random_uuid(), session_id uuid not null references public.live_sessions(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade,
 full_name text not null, phone text not null,
 status text not null default 'awaiting_payment' check(status in ('awaiting_payment','pending_review','confirmed','rejected')),
 access_code_used boolean not null default false, created_at timestamptz not null default now(),
 unique(session_id,student_id)
);
alter table public.live_sessions enable row level security;
alter table public.live_access_codes enable row level security;
alter table public.live_bookings enable row level security;
drop policy if exists "Published live sessions readable" on public.live_sessions;
create policy "Published live sessions readable" on public.live_sessions for select to anon,authenticated using(is_published=true or (auth.role() = 'authenticated' and public.dagi_is_admin()));
drop policy if exists "Admins manage live sessions" on public.live_sessions;
create policy "Admins manage live sessions" on public.live_sessions for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Students read own live bookings" on public.live_bookings;
create policy "Students read own live bookings" on public.live_bookings for select to authenticated using(student_id=auth.uid());
drop policy if exists "Students create live bookings" on public.live_bookings;
create policy "Students create live bookings" on public.live_bookings for insert to authenticated with check(student_id=auth.uid());
drop policy if exists "Admins manage live bookings" on public.live_bookings;
create policy "Admins manage live bookings" on public.live_bookings for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Students read own live access codes" on public.live_access_codes;
create policy "Students read own live access codes" on public.live_access_codes for select to authenticated using(student_id=auth.uid());
drop policy if exists "Admins manage live codes" on public.live_access_codes;
create policy "Admins manage live codes" on public.live_access_codes for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

-- About Dagi profile and credentials are editable by admins.
create table if not exists public.site_content(
 content_key text primary key, content_value text not null default '', updated_at timestamptz not null default now()
);
create table if not exists public.coach_credentials(
 id uuid primary key default gen_random_uuid(), title text not null, issuer text not null default '',
 issued_on date, file_path text, created_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
alter table public.coach_credentials enable row level security;
drop policy if exists "Site content readable" on public.site_content;
create policy "Site content readable" on public.site_content for select to anon,authenticated using(true);
drop policy if exists "Admin edits site content" on public.site_content;
create policy "Admin edits site content" on public.site_content for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Credentials readable" on public.coach_credentials;
create policy "Credentials readable" on public.coach_credentials for select to anon,authenticated using(true);
drop policy if exists "Admin manages credentials" on public.coach_credentials;
create policy "Admin manages credentials" on public.coach_credentials for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

-- Private uploads; user files are scoped to their own UUID folder, admin can read all.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('dagi-student-files','dagi-student-files',false,52428800,array['image/jpeg','image/png','application/pdf','audio/webm','audio/mp4','video/mp4','video/webm'])
on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('dagi-coach-credentials','dagi-coach-credentials',false,20971520,array['image/jpeg','image/png','application/pdf'])
on conflict(id) do nothing;
drop policy if exists "Student uploads own Dagi files" on storage.objects;
create policy "Student uploads own Dagi files" on storage.objects for insert to authenticated
with check(bucket_id='dagi-student-files' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Student reads own Dagi files" on storage.objects;
create policy "Student reads own Dagi files" on storage.objects for select to authenticated
using(bucket_id='dagi-student-files' and ((storage.foldername(name))[1]=auth.uid()::text or public.dagi_is_admin()));
drop policy if exists "Admin manages coach credentials files" on storage.objects;
create policy "Admin manages coach credentials files" on storage.objects for all to authenticated
using(bucket_id='dagi-coach-credentials' and public.dagi_is_admin())
with check(bucket_id='dagi-coach-credentials' and public.dagi_is_admin());

-- Safe default content rows; replace with verified biography rather than invented claims.
insert into public.site_content(content_key,content_value) values
('coach_bio',''),('coach_experience',''),('coach_phone',''),('coach_social','')
on conflict(content_key) do nothing;

create table if not exists public.live_payments(
 id uuid primary key default gen_random_uuid(), booking_id uuid not null references public.live_bookings(id) on delete cascade,
 student_id uuid not null references public.profiles(id) on delete cascade,
 payment_method text not null check(payment_method in ('telebirr','bank_transfer')),
 amount_etb integer not null check(amount_etb>=0), transaction_reference text not null, receipt_path text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')), admin_note text,
 created_at timestamptz not null default now()
);
alter table public.live_payments enable row level security;
drop policy if exists "Students read own live payments" on public.live_payments;
create policy "Students read own live payments" on public.live_payments for select to authenticated using(student_id=auth.uid());
drop policy if exists "Students create own live payments" on public.live_payments;
create policy "Students create own live payments" on public.live_payments for insert to authenticated with check(
 student_id=auth.uid() and exists(select 1 from public.live_bookings b
   where b.id=booking_id and b.student_id=auth.uid())
);
drop policy if exists "Admins manage live payments" on public.live_payments;
create policy "Admins manage live payments" on public.live_payments for all to authenticated using(public.dagi_is_admin()) with check(public.dagi_is_admin());

create or replace function public.book_dagi_live_session(
 p_session_id uuid,p_full_name text,p_phone text,p_access_code text default ''
) returns text language plpgsql security definer set search_path=public
as $$
declare s public.live_sessions%rowtype; v_active boolean:=false; v_code uuid;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 select * into s from public.live_sessions where id=p_session_id and is_published=true;
 if not found then raise exception 'Session unavailable'; end if;
 if char_length(trim(p_full_name))<2 or char_length(trim(p_phone))<7 then raise exception 'Name and phone are required'; end if;
 if (select count(*) from public.live_bookings where session_id=p_session_id and status in ('confirmed','pending_review')) >= s.capacity then
   raise exception 'This live session is full';
 end if;
 if s.price_etb=0 and s.required_course_id is null then
   insert into public.live_bookings(session_id,student_id,full_name,phone,status)
   values(p_session_id,auth.uid(),trim(p_full_name),trim(p_phone),'confirmed')
   on conflict(session_id,student_id) do update set status='confirmed',full_name=excluded.full_name,phone=excluded.phone;
   return 'confirmed';
 end if;
 if s.required_course_id is not null then
   select exists(select 1 from public.course_enrollments where student_id=auth.uid() and course_id=s.required_course_id and status='active') into v_active;
 end if;
 if v_active then
   if coalesce(trim(p_access_code),'')='' then raise exception 'Enter the personal access code issued by Admin'; end if;
   select id into v_code from public.live_access_codes
    where session_id=p_session_id and student_id=auth.uid()
      and used_at is null and (course_id is null or course_id=s.required_course_id) and code_hash=encode(digest(trim(p_access_code),'sha256'),'hex')
    for update;
   if v_code is null then raise exception 'Access code is invalid or already used'; end if;
   update public.live_access_codes set used_at=now() where id=v_code;
   insert into public.live_bookings(session_id,student_id,full_name,phone,status,access_code_used)
   values(p_session_id,auth.uid(),trim(p_full_name),trim(p_phone),'confirmed',true)
   on conflict(session_id,student_id) do update set status='confirmed',access_code_used=true,full_name=excluded.full_name,phone=excluded.phone;
   return 'confirmed';
 end if;
 insert into public.live_bookings(session_id,student_id,full_name,phone,status)
 values(p_session_id,auth.uid(),trim(p_full_name),trim(p_phone),'awaiting_payment')
 on conflict(session_id,student_id) do update set status='awaiting_payment',full_name=excluded.full_name,phone=excluded.phone;
 return 'awaiting_payment';
end $$;
revoke all on function public.book_dagi_live_session(uuid,text,text,text) from public;
grant execute on function public.book_dagi_live_session(uuid,text,text,text) to authenticated;

create or replace function public.review_dagi_live_payment(p_payment_id uuid,p_decision text,p_note text default '')
returns void language plpgsql security definer set search_path=public
as $$
declare b uuid;
begin
 if not public.dagi_is_admin() then raise exception 'Admin only'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'Invalid decision'; end if;
 select booking_id into b from public.live_payments where id=p_payment_id and status='pending' for update;
 if b is null then raise exception 'Pending live payment not found'; end if;
 update public.live_payments set status=p_decision,admin_note=left(coalesce(p_note,''),500) where id=p_payment_id;
 update public.live_bookings set status=case when p_decision='approved' then 'confirmed' else 'rejected' end where id=b;
end $$;
revoke all on function public.review_dagi_live_payment(uuid,text,text) from public;
grant execute on function public.review_dagi_live_payment(uuid,text,text) to authenticated;

-- Replace older recursive admin policies with helper-based checks.
drop policy if exists "Admins manage courses" on public.courses;
create policy "Admins manage courses" on public.courses for all to authenticated
using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Admins review enrollments" on public.course_enrollments;
create policy "Admins review enrollments" on public.course_enrollments for update to authenticated
using(public.dagi_is_admin()) with check(public.dagi_is_admin());
drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles for select to authenticated
using(id=auth.uid() or public.dagi_is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('payment-receipts','payment-receipts',false,5242880,array['image/jpeg','image/png','application/pdf'])
on conflict(id) do nothing;
drop policy if exists "Students upload own payment receipts" on storage.objects;
create policy "Students upload own payment receipts" on storage.objects for insert to authenticated
with check(bucket_id='payment-receipts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Admins read payment receipts" on storage.objects;
create policy "Admins read payment receipts" on storage.objects for select to authenticated
using(bucket_id='payment-receipts' and public.dagi_is_admin());

drop policy if exists "Public reads coach credentials" on storage.objects;
create policy "Public reads coach credentials" on storage.objects for select to anon,authenticated
using(bucket_id='dagi-coach-credentials');

create or replace function public.submit_dagi_course_enrollment_for_review(p_enrollment_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.course_enrollments e join public.course_payments p on p.enrollment_id=e.id
   where e.id=p_enrollment_id and e.student_id=auth.uid() and p.status='pending') then
   raise exception 'Pending payment proof not found';
 end if;
 update public.course_enrollments set status='pending_review'
 where id=p_enrollment_id and student_id=auth.uid() and status in ('awaiting_payment','rejected');
end $$;
revoke all on function public.submit_dagi_course_enrollment_for_review(uuid) from public;
grant execute on function public.submit_dagi_course_enrollment_for_review(uuid) to authenticated;

create or replace function public.submit_dagi_live_booking_for_review(p_booking_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if not exists(select 1 from public.live_bookings b join public.live_payments p on p.booking_id=b.id
   where b.id=p_booking_id and b.student_id=auth.uid() and p.status='pending') then
   raise exception 'Pending live payment proof not found';
 end if;
 update public.live_bookings set status='pending_review'
 where id=p_booking_id and student_id=auth.uid() and status='awaiting_payment';
end $$;
revoke all on function public.submit_dagi_live_booking_for_review(uuid) from public;
grant execute on function public.submit_dagi_live_booking_for_review(uuid) to authenticated;
