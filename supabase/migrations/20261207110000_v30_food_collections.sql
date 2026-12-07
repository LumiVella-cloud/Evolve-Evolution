begin;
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
commit;
