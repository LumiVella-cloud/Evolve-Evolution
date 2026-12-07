-- Draft migration; review and test before installation.
begin;
create table public.evolve_sanctuary_discoveries(
 user_id uuid not null references auth.users(id) on delete cascade,
 milestone integer not null check(milestone in (10,50,100,250,500,750)),
 discovered_at timestamptz not null default now(),primary key(user_id,milestone)
);
alter table public.evolve_sanctuary_discoveries enable row level security;
revoke all on public.evolve_sanctuary_discoveries from public,anon,authenticated;
grant select on public.evolve_sanctuary_discoveries to authenticated;
create policy owner_read on public.evolve_sanctuary_discoveries for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create function public.evolve_reveal_treasure(p_milestone integer) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); xp bigint;
begin
 if uid is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 if p_milestone is null or p_milestone not in (10,50,100,250,500,750) then raise exception 'Unknown milestone'; end if;
 select count(distinct (d.run_id,d.day_number))*10 into xp from public.evolve_challenge_days d join public.evolve_challenge_runs r on r.id=d.run_id and r.user_id=uid where d.user_id=uid and d.day_number between 1 and r.duration_days and r.start_day+d.day_number-1<=current_date;
 if xp<p_milestone then raise exception 'Milestone not reached'; end if;
 insert into public.evolve_sanctuary_discoveries(user_id,milestone) values(uid,p_milestone) on conflict do nothing;
end $$;
revoke all on function public.evolve_reveal_treasure(integer) from public,anon,authenticated;
grant execute on function public.evolve_reveal_treasure(integer) to authenticated;
commit;
