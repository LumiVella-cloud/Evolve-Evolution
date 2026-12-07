begin;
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
commit;
