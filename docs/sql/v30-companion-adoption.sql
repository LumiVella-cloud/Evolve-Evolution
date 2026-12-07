-- Optional additive migration; review and install before enabling cross-device adoption.
begin;
create table public.evolve_companions (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 species text not null check(species in ('fox','rabbit','owl','dragon','cat','puppy')),
 name text not null check(length(trim(name)) between 1 and 30),
 pause_mode boolean not null default false,
 adopted_at timestamptz not null default now()
);
alter table public.evolve_companions enable row level security;
revoke all on public.evolve_companions from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_companions to authenticated;
create policy owner_wellness on public.evolve_companions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
commit;
