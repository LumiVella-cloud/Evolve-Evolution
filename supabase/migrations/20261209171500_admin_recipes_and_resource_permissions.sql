begin;
create table public.evolve_published_recipes (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(btrim(title)) between 1 and 150),
 meal_type text not null check(meal_type in ('Breakfast','Lunch','Dinner','Snack')),
 preference text not null check(preference in ('Plant-based','Vegetarian','Mixed')),
 ingredients text[] not null check(cardinality(ingredients) between 1 and 40),
 instructions text not null check(length(btrim(instructions)) between 1 and 8000),
 published boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.evolve_published_recipes enable row level security;
grant select,insert,update,delete on public.evolve_published_recipes to authenticated;
create policy "Admin manages published recipes" on public.evolve_published_recipes
 for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy "Members read published recipes" on public.evolve_published_recipes
 for select to authenticated using(published and public.evolve_wellness_allowed());

drop policy if exists "verified account required" on public.evolve_member_content;
create policy "Restrict member resource reads" on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'evolve-member-media' or public.evolve_is_admin() or
   (public.evolve_verified() and exists(select 1 from public.evolve_member_content c
    where c.object_path=objects.name and c.published)));
create policy "Restrict member resource uploads" on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'evolve-member-media' or public.evolve_is_admin());
create policy "Restrict member resource changes" on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'evolve-member-media' or public.evolve_is_admin())
 with check(bucket_id<>'evolve-member-media' or public.evolve_is_admin());
create policy "Restrict member resource deletion" on storage.objects as restrictive for delete to authenticated
 using(bucket_id<>'evolve-member-media' or public.evolve_is_admin());
create policy "Block anonymous member files" on storage.objects as restrictive for all to anon
 using(bucket_id<>'evolve-member-media') with check(bucket_id<>'evolve-member-media');
commit;