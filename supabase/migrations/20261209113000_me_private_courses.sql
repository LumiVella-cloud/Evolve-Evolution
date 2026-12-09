begin;
create table public.evolve_me_courses (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references auth.users(id),
 title text not null check (length(btrim(title)) between 1 and 150),
 description text not null default '' check(length(description)<=4000)
);
create table public.evolve_me_course_access (
 course_id uuid references public.evolve_me_courses(id) on delete cascade,
 member_id uuid references auth.users(id) on delete cascade,
 code_hash bytea not null,
 unlocked boolean not null default false,
 primary key(course_id,member_id)
);
alter table public.evolve_me_courses enable row level security;
alter table public.evolve_me_course_access enable row level security;
revoke all on public.evolve_me_course_access from anon, authenticated;

create function public.evolve_me_course_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select raw_app_meta_data->>'member_profile_type'='me_admin'
   from auth.users where id=auth.uid() and email_confirmed_at is not null),false)
   or coalesce(public.evolve_is_admin(),false)
$$;
create function public.evolve_me_course_unlocked(p_course uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.evolve_me_course_access
 where course_id=p_course and member_id=auth.uid() and unlocked)
$$;
create policy "Course admins manage courses" on public.evolve_me_courses
 for all to authenticated using(public.evolve_me_course_admin()) with check(public.evolve_me_course_admin());
create policy "Members read unlocked courses" on public.evolve_me_courses
 for select to authenticated using(public.evolve_me_course_unlocked(id));
grant select,insert on public.evolve_me_courses to authenticated;

create function public.evolve_me_assign_course(p_course uuid,p_login text) returns text
language plpgsql security definer set search_path='' as $$
declare member uuid; code text:=replace(gen_random_uuid()::text,'-',''); login text:=lower(btrim(p_login));
begin
 if not public.evolve_me_course_admin() then raise exception 'M.E course admin access required'; end if;
 if not exists(select 1 from public.evolve_me_courses where id=p_course) then raise exception 'Course unavailable'; end if;
 select id into member from auth.users where lower(email)=
   case when position('@' in login)>0 then login else login||'@member-login.invalid' end
   and email_confirmed_at is not null;
 if member is null then raise exception 'A verified account with that login was not found'; end if;
 insert into public.evolve_me_course_access(course_id,member_id,code_hash)
 values(p_course,member,sha256(convert_to(code,'UTF8')))
 on conflict(course_id,member_id) do update set code_hash=excluded.code_hash,unlocked=false;
 return code;
end $$;
create function public.evolve_me_unlock_course(p_code text) returns uuid
language plpgsql security definer set search_path='' as $$
declare course uuid;
begin
 if auth.uid() is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 if p_code is null or btrim(p_code) !~ '^[0-9a-fA-F]{32}$' then raise exception 'Invalid course code'; end if;
 update public.evolve_me_course_access set unlocked=true
 where member_id=auth.uid() and code_hash=sha256(convert_to(lower(btrim(p_code)),'UTF8'))
 returning course_id into course;
 if course is null then raise exception 'This course code is invalid for your account'; end if;
 return course;
end $$;
revoke execute on function public.evolve_me_course_admin(), public.evolve_me_course_unlocked(uuid),
 public.evolve_me_assign_course(uuid,text), public.evolve_me_unlock_course(text) from public, anon;
grant execute on function public.evolve_me_course_admin(), public.evolve_me_course_unlocked(uuid),
 public.evolve_me_assign_course(uuid,text), public.evolve_me_unlock_course(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit)
 values('evolve-me-courses','evolve-me-courses',false,52428800);
create policy "M.E course admins upload files" on storage.objects for insert to authenticated
 with check(bucket_id='evolve-me-courses' and public.evolve_me_course_admin()
   and exists(select 1 from public.evolve_me_courses c where c.id::text=(storage.foldername(name))[1]));
create policy "M.E course files are private" on storage.objects for select to authenticated
 using(bucket_id='evolve-me-courses' and (public.evolve_me_course_admin() or
   exists(select 1 from public.evolve_me_courses c where c.id::text=(storage.foldername(name))[1]
     and public.evolve_me_course_unlocked(c.id))));
-- The existing storage policy also permits other non-library buckets.
create policy "Require M.E course download permission" on storage.objects as restrictive
 for select to authenticated using(bucket_id<>'evolve-me-courses' or
   (auth.uid() is not null and (public.evolve_me_course_admin() or
    exists(select 1 from public.evolve_me_courses c where c.id::text=(storage.foldername(name))[1]
      and public.evolve_me_course_unlocked(c.id)))));
create policy "Require M.E course upload permission" on storage.objects as restrictive
 for insert to authenticated with check(bucket_id<>'evolve-me-courses' or
   (auth.uid() is not null and public.evolve_me_course_admin() and
    exists(select 1 from public.evolve_me_courses c where c.id::text=(storage.foldername(name))[1])));
create policy "Prevent M.E course object changes" on storage.objects as restrictive
 for update to authenticated using(bucket_id<>'evolve-me-courses') with check(bucket_id<>'evolve-me-courses');
create policy "Prevent M.E course object deletion" on storage.objects as restrictive
 for delete to authenticated using(bucket_id<>'evolve-me-courses');
create policy "Block anonymous M.E course objects" on storage.objects as restrictive
 for all to anon using(bucket_id<>'evolve-me-courses') with check(bucket_id<>'evolve-me-courses');
commit;
