begin;
create table public.evolve_grocery_items(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, title text not null check(char_length(trim(title)) between 1 and 200),category text not null check(category in ('Produce','Protein','Pantry','Dairy and alternatives','Frozen','Other')),checked boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_grocery_items enable row level security;
revoke all on public.evolve_grocery_items from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_grocery_items to authenticated;
create policy owner_wellness on public.evolve_grocery_items for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_grocery_owner on public.evolve_grocery_items(user_id,created_at);
commit;