begin;
create table public.evolve_restoration_sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,day date not null,activity text not null check(activity in ('breath','ground','rest')),minutes integer not null check(minutes in (1,3,5,10)),created_at timestamptz not null default now());
alter table public.evolve_restoration_sessions enable row level security;
revoke all on public.evolve_restoration_sessions from public,anon,authenticated;
grant select,insert,delete on public.evolve_restoration_sessions to authenticated;
create policy owner_wellness on public.evolve_restoration_sessions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_restoration_owner_day on public.evolve_restoration_sessions(user_id,day desc);
commit;