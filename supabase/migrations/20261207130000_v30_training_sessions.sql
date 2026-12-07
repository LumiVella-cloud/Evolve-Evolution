begin;
create table public.evolve_training_sessions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null default current_date,
 title text not null check(length(trim(title)) between 1 and 150),
 duration_minutes integer check(duration_minutes between 1 and 1440),
 created_at timestamptz not null default now(),
 unique(id,user_id)
);
create table public.evolve_training_sets(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 session_id uuid not null,
 exercise text not null check(length(trim(exercise)) between 1 and 150),
 set_number integer not null check(set_number between 1 and 200),
 reps integer not null check(reps between 1 and 1000),
 weight_kg numeric check(weight_kg between 0 and 2000),
 rpe numeric check(rpe between 1 and 10),
 rir integer check(rir between 0 and 20),
 set_type text not null default 'standard' check(set_type in ('standard','warmup','superset','drop')),
 group_label text check(length(group_label)<=40),
 foreign key(session_id,user_id) references public.evolve_training_sessions(id,user_id) on delete cascade
);
create index evolve_training_sessions_owner_day on public.evolve_training_sessions(user_id,day);
create index evolve_training_sets_session on public.evolve_training_sets(session_id);
do $$ declare t text; begin
 foreach t in array array['evolve_training_sessions','evolve_training_sets'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy owner_wellness on public.%I for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed())',t);
 end loop;
end $$;
commit;
