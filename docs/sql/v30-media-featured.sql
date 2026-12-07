begin;
alter table public.evolve_member_content add column featured boolean not null default false;
alter table public.evolve_articles add column featured boolean not null default false;
commit;
-- Requires v30-media-articles.sql first. Existing RLS remains in force.
