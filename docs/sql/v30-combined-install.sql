-- Manual installation only. Do not also apply individual migrations.
-- Requires existing wellness consent helper and provider budget migration.
begin;
-- 20261207103000_v30_food_diary.sql

create table public.evolve_food_diary (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null,
 meal text not null check(meal in ('breakfast','lunch','dinner','snack')),
 source text not null check(source in ('usda','openfoodfacts','custom')),
 source_id text check(length(source_id)<=150),
 food_name text not null check(length(trim(food_name)) between 1 and 250),
 brand text check(length(brand)<=250),
 unit text not null check(unit in ('g','ml')),
 amount numeric not null check(amount>0 and amount<=5000),
 basis_confirmed boolean not null check(basis_confirmed),
 kcal_per100 numeric check(kcal_per100 between 0 and 1000),
 protein_per100 numeric check(protein_per100 between 0 and 100),
 carbs_per100 numeric check(carbs_per100 between 0 and 100),
 fat_per100 numeric check(fat_per100 between 0 and 100),
 fiber_per100 numeric check(fiber_per100 between 0 and 100),
 sugar_per100 numeric check(sugar_per100 between 0 and 100),
 sodium_mg_per100 numeric check(sodium_mg_per100 between 0 and 100000),
 created_at timestamptz not null default now(),
 check(source<>'usda' or unit='g')
);
create index evolve_food_diary_owner_day_idx on public.evolve_food_diary(user_id,day);
alter table public.evolve_food_diary enable row level security;
revoke all on public.evolve_food_diary from public,anon,authenticated;
grant select,insert,delete on public.evolve_food_diary to authenticated;
create policy evolve_food_diary_read on public.evolve_food_diary for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create policy evolve_food_diary_add on public.evolve_food_diary for insert to authenticated with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create policy evolve_food_diary_remove on public.evolve_food_diary for delete to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());

-- 20261207110000_v30_food_collections.sql

create table public.evolve_food_favourites(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 250),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=8192),
 created_at timestamptz not null default now()
);
create table public.evolve_food_recipes(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 250),
 servings numeric not null check(servings>0 and servings<=1000),
 ingredients jsonb not null check(jsonb_typeof(ingredients)='array' and octet_length(ingredients::text)<=65536),
 created_at timestamptz not null default now()
);
create table public.evolve_food_goals(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 kcal numeric check(kcal>0 and kcal<=10000),
 protein numeric check(protein>0 and protein<=1000),
 carbs numeric check(carbs>0 and carbs<=2000),
 fat numeric check(fat>0 and fat<=1000),
 updated_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['evolve_food_favourites','evolve_food_recipes','evolve_food_goals'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy owner_wellness on public.%I for all to authenticated using (user_id=auth.uid() and public.evolve_wellness_allowed()) with check (user_id=auth.uid() and public.evolve_wellness_allowed())',t);
 end loop;
end $$;
create index evolve_food_favourites_owner_idx on public.evolve_food_favourites(user_id);
create index evolve_food_recipes_owner_idx on public.evolve_food_recipes(user_id);

-- 20261207120000_v30_food_member_limits.sql

create table public.evolve_food_member_budget(
 user_id uuid primary key references auth.users(id) on delete cascade,
 requests_at timestamptz[] not null default '{}'
);
alter table public.evolve_food_member_budget enable row level security;
revoke all on public.evolve_food_member_budget from public,anon,authenticated;
create function public.evolve_food_take_member_budget(p_user_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare recent timestamptz[]; t timestamptz;
begin
 if p_user_id is null then return false; end if;
 insert into public.evolve_food_member_budget(user_id) values(p_user_id) on conflict do nothing;
 select requests_at into recent from public.evolve_food_member_budget where user_id=p_user_id for update;
 t:=clock_timestamp();
 select coalesce(array_agg(x),'{}'::timestamptz[]) into recent from unnest(recent) x where x>t-interval '1 minute';
 if cardinality(recent)>=5 then return false; end if;
 update public.evolve_food_member_budget set requests_at=array_append(recent,t) where user_id=p_user_id;
 return true;
end $$;
revoke all on function public.evolve_food_take_member_budget(uuid) from public,anon,authenticated;
grant execute on function public.evolve_food_take_member_budget(uuid) to service_role;

-- 20261207130000_v30_training_sessions.sql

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

-- 20261207131000_v30_training_save.sql

create function public.evolve_save_training_session(p_day date,p_title text,p_duration integer,p_sets jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; item jsonb; n integer:=0;
begin
 if auth.uid() is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 if p_sets is null or jsonb_typeof(p_sets)<>'array' then raise exception 'Invalid sets'; end if;
 if jsonb_array_length(p_sets) not between 1 and 200 then raise exception 'Invalid set count'; end if;
 insert into public.evolve_training_sessions(day,title,duration_minutes) values(p_day,p_title,p_duration) returning id into sid;
 for item in select value from jsonb_array_elements(p_sets) loop
 n:=n+1;
 insert into public.evolve_training_sets(session_id,exercise,set_number,reps,weight_kg,rpe,rir,set_type,group_label)
 values(sid,item->>'exercise',n,(item->>'reps')::integer,(item->>'weight_kg')::numeric,(item->>'rpe')::numeric,(item->>'rir')::integer,item->>'set_type',item->>'group_label');
 end loop;
 return sid;
end $$;
revoke all on function public.evolve_save_training_session(date,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.evolve_save_training_session(date,text,integer,jsonb) to authenticated;

-- 20261207140000_v30_personal_planning.sql

create table public.evolve_wellness_preferences(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 experience text check(experience in ('beginner','intermediate','advanced')),
 training_days integer check(training_days between 1 and 7),
 duration_minutes integer check(duration_minutes between 10 and 120),
 equipment text check(length(equipment)<=500),
 dietary_preferences text check(length(dietary_preferences)<=500),
 focus text check(length(focus)<=500),
 updated_at timestamptz not null default now()
);
create table public.evolve_personal_goals(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 200),category text not null check(category in ('fitness','wellness','personal','career','other')),
 target_date date,progress integer not null default 0 check(progress between 0 and 100),created_at timestamptz not null default now()
);
create table public.evolve_custom_habits(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 150),active boolean not null default true,unique(id,user_id)
);
create table public.evolve_custom_habit_days(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,habit_id uuid not null,day date not null,
 primary key(habit_id,day),foreign key(habit_id,user_id) references public.evolve_custom_habits(id,user_id) on delete cascade
);
create table public.evolve_personal_journal(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null,title text not null check(length(trim(title)) between 1 and 200),body text not null check(length(trim(body)) between 1 and 20000),
 category text not null check(category in ('reflection','gratitude','fitness','dream','other')),created_at timestamptz not null default now()
);
create table public.evolve_personal_events(
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 200),day date not null,start_time time,
 category text not null check(category in ('workout','meal','appointment','selfcare','personal','task')),completed boolean not null default false
);
do $$ declare t text; begin
 foreach t in array array['evolve_wellness_preferences','evolve_personal_goals','evolve_custom_habits','evolve_custom_habit_days','evolve_personal_journal','evolve_personal_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy owner_wellness on public.%I for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed())',t);
 end loop;
end $$;
create index evolve_personal_journal_owner_day on public.evolve_personal_journal(user_id,day);
create index evolve_personal_events_owner_day on public.evolve_personal_events(user_id,day);
create index evolve_custom_habit_days_owner_day on public.evolve_custom_habit_days(user_id,day);

-- 20261207150000_v30_wellness_logs.sql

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

-- 20261207160000_v30_challenges.sql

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
