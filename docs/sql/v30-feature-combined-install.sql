-- Pending feature migrations only. Run only if NONE of these nine migrations have been installed.
-- Sanctuary combined migration is separate. Review against production schema first.
begin;
-- v30-saved-programmes

create table public.evolve_saved_programmes(user_id uuid primary key references auth.users(id) on delete cascade, programme jsonb not null check(jsonb_typeof(programme)='array' and jsonb_array_length(programme) between 2 and 5 and octet_length(programme::text)<50000), updated_at timestamptz not null default now());
alter table public.evolve_saved_programmes enable row level security;
revoke all on public.evolve_saved_programmes from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_saved_programmes to authenticated;
create policy owner_wellness on public.evolve_saved_programmes for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());


-- v30-cardio-sessions

create table public.evolve_cardio_sessions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 day date not null,
 activity text not null check(activity in ('Walking','Running','Cycling','Swimming','Rowing','Elliptical','Other')),
 minutes integer not null check(minutes between 1 and 1440),
 distance_km numeric check(distance_km between 0 and 1000),
 effort integer check(effort between 1 and 10),
 created_at timestamptz not null default now()
);
alter table public.evolve_cardio_sessions enable row level security;
revoke all on public.evolve_cardio_sessions from public,anon,authenticated;
grant select,insert,delete on public.evolve_cardio_sessions to authenticated;
create policy owner_wellness on public.evolve_cardio_sessions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_cardio_owner_day on public.evolve_cardio_sessions(user_id,day desc);


-- v30-grocery-items

create table public.evolve_grocery_items(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, title text not null check(char_length(trim(title)) between 1 and 200),category text not null check(category in ('Produce','Protein','Pantry','Dairy and alternatives','Frozen','Other')),checked boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_grocery_items enable row level security;
revoke all on public.evolve_grocery_items from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_grocery_items to authenticated;
create policy owner_wellness on public.evolve_grocery_items for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_grocery_owner on public.evolve_grocery_items(user_id,created_at);


-- v30-restoration-sessions

create table public.evolve_restoration_sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,day date not null,activity text not null check(activity in ('breath','ground','rest')),minutes integer not null check(minutes in (1,3,5,10)),created_at timestamptz not null default now());
alter table public.evolve_restoration_sessions enable row level security;
revoke all on public.evolve_restoration_sessions from public,anon,authenticated;
grant select,insert,delete on public.evolve_restoration_sessions to authenticated;
create policy owner_wellness on public.evolve_restoration_sessions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_restoration_owner_day on public.evolve_restoration_sessions(user_id,day desc);


-- v30-health-journal

create table public.evolve_health_journal(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,day date not null,kind text not null check(kind in ('cycle_start','cycle_end','symptom','personal_note')),entry text not null default '' check(char_length(entry)<=2000),created_at timestamptz not null default now());
alter table public.evolve_health_journal enable row level security;
revoke all on public.evolve_health_journal from public,anon,authenticated;
grant select,insert,delete on public.evolve_health_journal to authenticated;
create policy owner_wellness on public.evolve_health_journal for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_health_journal_owner on public.evolve_health_journal(user_id,day desc);


-- v30-health-schedule

create table public.evolve_health_schedule(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,kind text not null check(kind in ('medication','supplement','appointment','bedtime')),title text not null check(char_length(trim(title)) between 1 and 160),day date not null,start_time time,completed boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_health_schedule enable row level security;
revoke all on public.evolve_health_schedule from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_health_schedule to authenticated;
create policy owner_wellness on public.evolve_health_schedule for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());
create index evolve_health_schedule_owner on public.evolve_health_schedule(user_id,day);


-- v30-academy-progress

create table public.evolve_academy_progress(user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,lesson_id text not null check(lesson_id in ('movement','nutrition','habits','rest','planning','reflection')),completed_at timestamptz not null default now(),primary key(user_id,lesson_id));
alter table public.evolve_academy_progress enable row level security;
revoke all on public.evolve_academy_progress from public,anon,authenticated;
grant select,insert,delete on public.evolve_academy_progress to authenticated;
create policy owner_wellness on public.evolve_academy_progress for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());


-- v30-business-announcements

create table public.evolve_business_announcements(id uuid primary key default gen_random_uuid(),title text not null check(char_length(trim(title)) between 1 and 150),body text not null check(char_length(trim(body)) between 1 and 3000),published boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_business_announcements enable row level security;
revoke all on public.evolve_business_announcements from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_business_announcements to authenticated;
create policy admin_manage on public.evolve_business_announcements for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy member_read on public.evolve_business_announcements for select to authenticated using(published and public.evolve_wellness_allowed());


-- v30-announcement-audit

create table public.evolve_announcement_audit(id bigint generated always as identity primary key,actor_id uuid,announcement_id uuid not null,action text not null check(action in ('INSERT','UPDATE','DELETE')),occurred_at timestamptz not null default now());
alter table public.evolve_announcement_audit enable row level security;
revoke all on public.evolve_announcement_audit from public,anon,authenticated;
grant select on public.evolve_announcement_audit to authenticated;
create policy admin_read on public.evolve_announcement_audit for select to authenticated using(public.evolve_is_admin());
create function public.evolve_audit_announcement() returns trigger language plpgsql security definer set search_path='' as $$
begin
if TG_OP='DELETE' then
insert into public.evolve_announcement_audit(actor_id,announcement_id,action) values(auth.uid(),old.id,TG_OP);
return old;
end if;
insert into public.evolve_announcement_audit(actor_id,announcement_id,action) values(auth.uid(),new.id,TG_OP);
return new;
end; $$;
revoke all on function public.evolve_audit_announcement() from public,anon,authenticated;
create trigger evolve_announcement_audit_trigger after insert or update or delete on public.evolve_business_announcements for each row execute function public.evolve_audit_announcement();

commit;
