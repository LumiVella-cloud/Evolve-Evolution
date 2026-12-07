-- Draft migration; requires sanctuary shop migration.
begin;
create table public.evolve_sanctuary_preferences(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 world text not null default 'home' check(world in ('home','forest','lagoon','orchard','moon','meadow','kingdom')),
 visible_items text[] not null default '{}' check(visible_items <@ array['butterfly','flower','bench','bed','fountain','cottage','tree']::text[] and cardinality(visible_items)<=7)
);
alter table public.evolve_sanctuary_preferences enable row level security;
revoke all on public.evolve_sanctuary_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_sanctuary_preferences to authenticated;
create policy owner_wellness on public.evolve_sanctuary_preferences for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
commit;
