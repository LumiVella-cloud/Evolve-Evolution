begin;
create table public.evolve_me_staff_notes(
 id uuid primary key default gen_random_uuid(),
 coach_id uuid not null references auth.users(id) on delete cascade,
 client_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.evolve_me_staff_notes enable row level security;
revoke all on public.evolve_me_staff_notes from anon,authenticated;
grant select,insert on public.evolve_me_staff_notes to authenticated;
create policy "Assigned coach reads own staff notes" on public.evolve_me_staff_notes for select to authenticated
 using (coach_id=auth.uid() and public.evolve_me_can_coach(coach_id,client_id));
create policy "Assigned coach writes own staff notes" on public.evolve_me_staff_notes for insert to authenticated
 with check (coach_id=auth.uid() and public.evolve_me_can_coach(coach_id,client_id));
create index evolve_me_notes_by_client on public.evolve_me_staff_notes(coach_id,client_id,created_at desc);

alter table public.evolve_me_media add column category text not null default 'general'
 check(category in ('general','confidence','mindset','workshops','activities'));
alter table public.evolve_me_media add column cover text not null default 'forest'
 check(cover in ('forest','movement','nourishment'));
alter table public.evolve_me_media add column featured boolean not null default false;

create function public.evolve_me_add_weekly_slots(p_first date,p_start time,p_end time,p_minutes integer,p_break integer,p_weeks integer)
returns integer language plpgsql security definer set search_path='' as $$
declare created integer;
begin
 if not public.evolve_me_is_coach() then raise exception 'Verified M.E coach access required'; end if;
 if p_first is null or p_start is null or p_end is null or p_minutes is null or p_break is null or p_weeks is null
   or p_weeks not between 1 and 12 or p_minutes not between 15 and 120 or p_break not between 0 and 120
   or p_end<=p_start or extract(epoch from (p_end-p_start))<p_minutes*60
   or p_first>(now() at time zone 'Africa/Johannesburg')::date+365
   or p_first<(now() at time zone 'Africa/Johannesburg')::date then
  raise exception 'Choose a valid future schedule of up to 12 weeks';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,49));
 with candidates as (
   select ((p_first + w*7 + p_start + offs*interval '1 minute') at time zone 'Africa/Johannesburg') as slot_time
   from pg_catalog.generate_series(0,p_weeks-1) w
   cross join pg_catalog.generate_series(0,floor(extract(epoch from (p_end-p_start))/60)::int-p_minutes,p_minutes+p_break) offs
 )
 insert into public.evolve_me_calendar_slots(coach_id,starts_at,duration_minutes)
 select auth.uid(),slot_time,p_minutes from candidates
 where slot_time>now() and not exists(
  select 1 from public.evolve_me_calendar_slots s
  where s.coach_id=auth.uid() and s.active and s.starts_at<slot_time+p_minutes*interval '1 minute'
    and slot_time<s.starts_at+s.duration_minutes*interval '1 minute')
 and not exists(select 1 from public.evolve_me_appointments a where a.coach_id=auth.uid()
    and a.status in ('proposed','confirmed') and a.starts_at<slot_time+p_minutes*interval '1 minute'
    and slot_time<a.starts_at+a.duration_minutes*interval '1 minute')
 on conflict(coach_id,starts_at) do nothing;
 get diagnostics created=row_count;
 return created;
end $$;
revoke all on function public.evolve_me_add_weekly_slots(date,time,time,integer,integer,integer) from public,anon;
grant execute on function public.evolve_me_add_weekly_slots(date,time,time,integer,integer,integer) to authenticated;
commit;