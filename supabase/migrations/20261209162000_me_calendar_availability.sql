begin;
create table public.evolve_me_calendar_slots(
 id uuid primary key default gen_random_uuid(),
 coach_id uuid not null references auth.users(id) on delete cascade,
 starts_at timestamptz not null,
 duration_minutes integer not null check(duration_minutes between 15 and 120),
 active boolean not null default true,
 unique(coach_id,starts_at)
);
alter table public.evolve_me_calendar_slots enable row level security;
grant select,insert on public.evolve_me_calendar_slots to authenticated;
grant update(active) on public.evolve_me_calendar_slots to authenticated;
create policy "Coach reads own M.E availability" on public.evolve_me_calendar_slots
 for select to authenticated using(coach_id=auth.uid() and public.evolve_me_is_coach());
create policy "Coach adds own future M.E availability" on public.evolve_me_calendar_slots
 for insert to authenticated with check(coach_id=auth.uid() and public.evolve_me_is_coach() and starts_at>now());
create policy "Coach updates own M.E availability" on public.evolve_me_calendar_slots
 for update to authenticated using(coach_id=auth.uid() and public.evolve_me_is_coach())
 with check(coach_id=auth.uid() and public.evolve_me_is_coach());

create function public.evolve_me_calendar_open_slots() returns table
 (id uuid,starts_at timestamptz,duration_minutes integer,coach_label text)
language sql stable security definer set search_path='' as $$
 select s.id,s.starts_at,s.duration_minutes,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),'M.E coach')
 from public.evolve_me_calendar_slots s join auth.users u on u.id=s.coach_id
 where s.active and s.starts_at>now() and public.evolve_me_active_pair(s.coach_id,auth.uid())
 and not exists(select 1 from public.evolve_me_appointments a where
   (a.coach_id=s.coach_id or a.client_id=auth.uid()) and a.status in ('proposed','confirmed')
   and a.starts_at<s.starts_at+s.duration_minutes*interval '1 minute'
   and s.starts_at<a.starts_at+a.duration_minutes*interval '1 minute')
 order by s.starts_at limit 100
$$;
create function public.evolve_me_book_calendar_slot(p_slot uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare slot public.evolve_me_calendar_slots%rowtype; booking uuid;
begin
 select * into slot from public.evolve_me_calendar_slots s where s.id=p_slot for update;
 if not found or not slot.active or slot.starts_at<=now()
   or not coalesce(public.evolve_me_active_pair(slot.coach_id,auth.uid()),false) then
   raise exception 'That coaching time is unavailable';
 end if;
 insert into public.evolve_me_appointments(coach_id,client_id,title,starts_at,duration_minutes,status)
 values(slot.coach_id,auth.uid(),'M.E coaching session',slot.starts_at,slot.duration_minutes,'confirmed')
 returning id into booking;
 return booking;
end $$;
revoke execute on function public.evolve_me_calendar_open_slots(),public.evolve_me_book_calendar_slot(uuid) from public,anon;
grant execute on function public.evolve_me_calendar_open_slots(),public.evolve_me_book_calendar_slot(uuid) to authenticated;
commit;