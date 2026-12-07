-- Draft migration. Install after v30-companion-adoption.sql.
begin;
create table public.evolve_sanctuary_inventory(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 item_id text not null check(item_id in ('bow','crown','lantern','stars')),
 equipped boolean not null default false,
 primary key(user_id,item_id)
);
alter table public.evolve_sanctuary_inventory enable row level security;
revoke all on public.evolve_sanctuary_inventory from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_sanctuary_inventory to authenticated;
create policy owner_wellness on public.evolve_sanctuary_inventory for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
commit;
