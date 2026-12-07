begin;
create table public.evolve_challenge_runs(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 150),start_day date not null,
 duration_days integer not null check(duration_days between 1 and 365),task text not null check(length(trim(task)) between 1 and 500),
 unique(id,user_id)
);
create table public.evolve_challenge_days(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 run_id uuid not null,day_number integer not null check(day_number between 1 and 365),
 primary key(run_id,day_number),foreign key(run_id,user_id) references public.evolve_challenge_runs(id,user_id) on delete cascade
);
do $$ declare t text; begin
 foreach t in array array['evolve_challenge_runs','evolve_challenge_days'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,delete on public.%I to authenticated',t);
 execute format('create policy owner_wellness on public.%I for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed())',t);
 end loop;
end $$;
create index evolve_challenge_runs_owner on public.evolve_challenge_runs(user_id);
commit;
