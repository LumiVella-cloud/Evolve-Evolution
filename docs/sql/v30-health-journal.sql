begin;
create table public.evolve_health_journal(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,day date not null,kind text not null check(kind in ('cycle_start','cycle_end','symptom','personal_note')),entry text not null default '' check(char_length(entry)<=2000),created_at timestamptz not null default now());
alter table public.evolve_health_journal enable row level security;
revoke all on public.evolve_health_journal from public,anon,authenticated;
grant select,insert,delete on public.evolve_health_journal to authenticated;
create policy owner_wellness on public.evolve_health_journal for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_health_journal_owner on public.evolve_health_journal(user_id,day desc);
commit;