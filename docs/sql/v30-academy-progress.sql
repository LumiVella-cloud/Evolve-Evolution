begin;
create table public.evolve_academy_progress(user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,lesson_id text not null check(lesson_id in ('movement','nutrition','habits','rest','planning','reflection')),completed_at timestamptz not null default now(),primary key(user_id,lesson_id));
alter table public.evolve_academy_progress enable row level security;
revoke all on public.evolve_academy_progress from public,anon,authenticated;
grant select,insert,delete on public.evolve_academy_progress to authenticated;
create policy owner_wellness on public.evolve_academy_progress for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
commit;