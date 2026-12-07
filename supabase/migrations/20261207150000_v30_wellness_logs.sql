begin;
create table public.evolve_wellness_daily(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null, steps integer check(steps between 0 and 200000),
 bedtime time,wake_time time,sleep_hours numeric check(sleep_hours between 0 and 24),
 sleep_quality integer check(sleep_quality between 1 and 5),energy integer check(energy between 1 and 5),
 soreness integer check(soreness between 1 and 5),stress integer check(stress between 1 and 5),
 mood text check(mood in ('calm','happy','sad','anxious','angry','tired','other')),
 reflection text check(length(reflection)<=4000),primary key(user_id,day)
);
create table public.evolve_hydration_drinks(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null, beverage text not null check(beverage in ('water','tea','coffee','other')),amount_ml integer not null check(amount_ml between 1 and 3000),created_at timestamptz not null default now()
);
create table public.evolve_optional_health_logs(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null,kind text not null check(kind in ('cycle','symptom','menopause','pregnancy','postpartum','blood_pressure','glucose','heart_rate','medication','supplement','lab','measurement','milestone')),
 entry text not null check(length(trim(entry)) between 1 and 4000),created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['evolve_wellness_daily','evolve_hydration_drinks','evolve_optional_health_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy owner_wellness on public.%I for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed())',t);
 end loop;
end $$;
create index evolve_hydration_owner_day on public.evolve_hydration_drinks(user_id,day);
create index evolve_optional_health_owner_day on public.evolve_optional_health_logs(user_id,day);
commit;
