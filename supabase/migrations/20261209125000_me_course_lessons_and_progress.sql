begin;
create table public.evolve_me_course_lessons (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references public.evolve_me_courses(id) on delete cascade,
 position integer not null check(position between 1 and 9999),
 title text not null check(length(btrim(title)) between 1 and 150),
 instructions text not null default '' check(length(instructions)<=12000),
 unique(course_id,position)
);
create table public.evolve_me_lesson_progress (
 member_id uuid not null references auth.users(id) on delete cascade,
 lesson_id uuid not null references public.evolve_me_course_lessons(id) on delete cascade,
 completed_at timestamptz not null default now(),
 primary key(member_id,lesson_id)
);
alter table public.evolve_me_course_lessons enable row level security;
alter table public.evolve_me_lesson_progress enable row level security;
grant select,insert on public.evolve_me_course_lessons to authenticated;
grant select,insert on public.evolve_me_lesson_progress to authenticated;
create policy "Read authorised M.E lessons" on public.evolve_me_course_lessons
 for select to authenticated using(public.evolve_me_course_admin() or public.evolve_me_course_unlocked(course_id));
create policy "Course admins add lessons" on public.evolve_me_course_lessons
 for insert to authenticated with check(public.evolve_me_course_admin());
create policy "Read own M.E lesson progress" on public.evolve_me_lesson_progress
 for select to authenticated using(member_id=auth.uid() and exists(
 select 1 from public.evolve_me_course_lessons l where l.id=lesson_id and public.evolve_me_course_unlocked(l.course_id)));
create policy "Complete own unlocked M.E lesson" on public.evolve_me_lesson_progress
 for insert to authenticated with check(member_id=auth.uid() and exists(
 select 1 from public.evolve_me_course_lessons l where l.id=lesson_id and public.evolve_me_course_unlocked(l.course_id)));

create function public.evolve_me_learning_summary() returns table
 (course_id uuid,course_title text,next_lesson uuid,next_title text,done_count bigint,lesson_count bigint)
language sql stable security invoker set search_path='' as $$
 select c.id,c.title,
  (array_agg(l.id order by l.position) filter(where p.lesson_id is null))[1],
  (array_agg(l.title order by l.position) filter(where p.lesson_id is null))[1],
  count(p.lesson_id),count(l.id)
 from public.evolve_me_courses c
 join public.evolve_me_course_lessons l on l.course_id=c.id
 left join public.evolve_me_lesson_progress p on p.lesson_id=l.id and p.member_id=auth.uid()
 where public.evolve_me_course_unlocked(c.id)
 group by c.id,c.title order by max(p.completed_at) desc nulls last,c.title
$$;
revoke execute on function public.evolve_me_learning_summary() from public,anon;
grant execute on function public.evolve_me_learning_summary() to authenticated;
commit;