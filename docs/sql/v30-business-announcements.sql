begin;
create table public.evolve_business_announcements(id uuid primary key default gen_random_uuid(),title text not null check(char_length(trim(title)) between 1 and 150),body text not null check(char_length(trim(body)) between 1 and 3000),published boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_business_announcements enable row level security;
revoke all on public.evolve_business_announcements from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_business_announcements to authenticated;
create policy admin_manage on public.evolve_business_announcements for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy member_read on public.evolve_business_announcements for select to authenticated using(published and public.evolve_wellness_allowed());
commit;