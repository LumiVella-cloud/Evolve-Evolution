begin;
alter table public.evolve_articles add column publish_at timestamptz;
drop policy member_read on public.evolve_articles;
create policy member_read on public.evolve_articles for select to authenticated using(published and (publish_at is null or publish_at<=now()) and public.evolve_wellness_allowed());
commit;
-- Requires article migration first. Scheduled articles become readable at the specified instant without a cron job.
