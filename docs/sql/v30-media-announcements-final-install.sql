-- Single atomic installation; stop if any target already exists.
begin;
do $$ begin
if exists(select 1 from pg_tables where schemaname='public' and tablename in ('evolve_articles','evolve_article_bookmarks','evolve_media_playback','evolve_business_announcements','evolve_announcement_audit')) or exists(select 1 from information_schema.columns where table_schema='public' and table_name='evolve_member_content' and column_name in ('collection_name','episode_number','featured')) or to_regprocedure('public.evolve_audit_announcement()') is not null then raise exception 'Existing migration objects detected; stop and reconcile'; end if;
if to_regclass('public.evolve_member_content') is null or to_regprocedure('public.evolve_is_admin()') is null or to_regprocedure('public.evolve_wellness_allowed()') is null then raise exception 'Missing required dependencies'; end if;
end $$;
-- Run only after confirming none of these migrations are installed.
create table public.evolve_articles(id uuid primary key default gen_random_uuid(),title text not null check(char_length(trim(title)) between 1 and 180),category text not null check(category in ('Fitness','Nutrition','Mindset','Restoration','Lifestyle','Personal growth')),author_name text not null check(char_length(trim(author_name)) between 1 and 100),summary text not null check(char_length(summary)<=500),body text not null check(char_length(trim(body)) between 1 and 40000),published boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_articles enable row level security;
revoke all on public.evolve_articles from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_articles to authenticated;
create policy admin_manage on public.evolve_articles for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy member_read on public.evolve_articles for select to authenticated using(published and public.evolve_wellness_allowed());
create table public.evolve_article_bookmarks(user_id uuid not null default auth.uid() references auth.users on delete cascade,article_id uuid not null references public.evolve_articles on delete cascade,primary key(user_id,article_id));
alter table public.evolve_article_bookmarks enable row level security;
revoke all on public.evolve_article_bookmarks from public,anon,authenticated;
grant select,insert,delete on public.evolve_article_bookmarks to authenticated;
create policy own_bookmarks on public.evolve_article_bookmarks for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_articles a where a.id=article_id and a.published));


alter table public.evolve_member_content add column collection_name text check(char_length(collection_name)<=120), add column episode_number integer check(episode_number between 1 and 10000);
create table public.evolve_media_playback(user_id uuid not null default auth.uid() references auth.users on delete cascade,content_id uuid not null references public.evolve_member_content(id) on delete cascade,position_seconds integer not null check(position_seconds between 0 and 864000),updated_at timestamptz not null default now(),primary key(user_id,content_id));
alter table public.evolve_media_playback enable row level security;
revoke all on public.evolve_media_playback from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_media_playback to authenticated;
create policy own_playback on public.evolve_media_playback for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_member_content c where c.id=content_id and c.published and c.media_type in ('video','audio')));


alter table public.evolve_member_content add column featured boolean not null default false;
alter table public.evolve_articles add column featured boolean not null default false;

-- Requires v30-media-articles.sql first. Existing RLS remains in force.


alter table public.evolve_articles add column publish_at timestamptz;
drop policy member_read on public.evolve_articles;
create policy member_read on public.evolve_articles for select to authenticated using(published and (publish_at is null or publish_at<=now()) and public.evolve_wellness_allowed());

-- Requires article migration first. Scheduled articles become readable at the specified instant without a cron job.



create table public.evolve_business_announcements(id uuid primary key default gen_random_uuid(),title text not null check(char_length(trim(title)) between 1 and 150),body text not null check(char_length(trim(body)) between 1 and 3000),published boolean not null default false,created_at timestamptz not null default now());
alter table public.evolve_business_announcements enable row level security;
revoke all on public.evolve_business_announcements from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_business_announcements to authenticated;
create policy admin_manage on public.evolve_business_announcements for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy member_read on public.evolve_business_announcements for select to authenticated using(published and public.evolve_wellness_allowed());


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
select count(*) as installed_tables,count(*) filter(where rowsecurity) as rls_enabled_tables from pg_tables where schemaname='public' and tablename in ('evolve_articles','evolve_article_bookmarks','evolve_media_playback','evolve_business_announcements','evolve_announcement_audit');
