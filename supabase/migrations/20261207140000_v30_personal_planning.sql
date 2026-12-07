begin;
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
commit;
