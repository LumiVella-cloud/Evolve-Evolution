begin;
create table public.evolve_me_course_awards(
 member_id uuid references auth.users(id) on delete cascade,
 course_id uuid references public.evolve_me_courses(id) on delete cascade,
 course_title text not null,
 earned_at timestamptz not null default now(),
 primary key (member_id,course_id)
);
alter table public.evolve_me_course_awards enable row level security;
revoke all on public.evolve_me_course_awards from anon,authenticated;
grant select on public.evolve_me_course_awards to authenticated;
create policy "Members read own course awards" on public.evolve_me_course_awards
 for select to authenticated using(member_id=auth.uid());
revoke insert on public.evolve_me_lesson_progress from authenticated;

create function public.evolve_me_complete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path='' as $$
declare member uuid:=auth.uid(); course uuid;
begin
 select l.course_id into course from public.evolve_me_course_lessons l where l.id=p_lesson;
 if member is null or course is null or not public.evolve_me_course_unlocked(course)
 then raise exception 'Unlock this course before completing a lesson'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(member::text||course::text,42));
 insert into public.evolve_me_lesson_progress(member_id,lesson_id) values(member,p_lesson) on conflict do nothing;
 if not exists(select 1 from public.evolve_me_course_lessons l where l.course_id=course
   and not exists(select 1 from public.evolve_me_lesson_progress p where p.member_id=member and p.lesson_id=l.id))
 then
   insert into public.evolve_me_course_awards(member_id,course_id,course_title)
   select member,c.id,c.title from public.evolve_me_courses c where c.id=course on conflict do nothing;
 end if;
end $$;

create function public.evolve_me_bookings_dashboard() returns table
 (course_id uuid,course_title text,member_id uuid,display_name text,login text,stage text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.evolve_me_course_admin() then raise exception 'M.E course admin access required'; end if;
 return query select c.id,c.title,b.member_id,coalesce(u.raw_user_meta_data->>'full_name','Member'),
 coalesce(u.raw_app_meta_data->>'member_username',u.email::text),
 case when a.unlocked then 'Unlocked' when a.member_id is not null then 'Code generated'
 when b.paid_at is not null then 'Ready for code' else 'Awaiting payment' end
 from public.evolve_me_course_bookings b join public.evolve_me_courses c on c.id=b.course_id
 join auth.users u on u.id=b.member_id
 left join public.evolve_me_course_access a on a.course_id=b.course_id and a.member_id=b.member_id
 order by b.requested_at desc;
end $$;
revoke execute on function public.evolve_me_complete_lesson(uuid),public.evolve_me_bookings_dashboard() from public,anon;
grant execute on function public.evolve_me_complete_lesson(uuid),public.evolve_me_bookings_dashboard() to authenticated;
commit;