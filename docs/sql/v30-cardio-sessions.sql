begin;
create table public.evolve_cardio_sessions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null,
 activity text not null check(activity in ('Walking','Running','Cycling','Swimming','Rowing','Elliptical','Other')),
 minutes integer not null check(minutes between 1 and 1440),
 distance_km numeric check(distance_km between 0 and 1000),
 effort integer check(effort between 1 and 10),
 created_at timestamptz not null default now()
);
alter table public.evolve_cardio_sessions enable row level security;
revoke all on public.evolve_cardio_sessions from public,anon,authenticated;
grant select,insert,delete on public.evolve_cardio_sessions to authenticated;
create policy owner_wellness on public.evolve_cardio_sessions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_cardio_owner_day on public.evolve_cardio_sessions(user_id,day desc);
commit;
