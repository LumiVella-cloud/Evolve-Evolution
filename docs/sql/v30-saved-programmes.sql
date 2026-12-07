begin;
create table public.evolve_saved_programmes(user_id uuid primary key references auth.users(id) on delete cascade, programme jsonb not null check(jsonb_typeof(programme)='array' and jsonb_array_length(programme) between 2 and 5 and octet_length(programme::text)<50000), updated_at timestamptz not null default now());
alter table public.evolve_saved_programmes enable row level security;
revoke all on public.evolve_saved_programmes from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_saved_programmes to authenticated;
create policy owner_wellness on public.evolve_saved_programmes for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
commit;