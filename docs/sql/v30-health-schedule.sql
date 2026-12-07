begin;
create table public.evolve_health_schedule(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,kind text not null check(kind in ('medication','supplement','appointment','bedtime')),title text not null check(char_length(trim(title)) between 1 and 160),day date not null,start_time time,completed boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_health_schedule enable row level security;
revoke all on public.evolve_health_schedule from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_health_schedule to authenticated;
create policy owner_wellness on public.evolve_health_schedule for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_health_schedule_owner on public.evolve_health_schedule(user_id,day);
commit;