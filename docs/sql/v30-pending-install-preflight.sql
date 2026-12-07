-- Read-only check: all expected pending tables must be absent before running combined installers.
with expected(group_name,table_name) as (values
('feature','evolve_saved_programmes'),('feature','evolve_cardio_sessions'),('feature','evolve_grocery_items'),('feature','evolve_restoration_sessions'),('feature','evolve_health_journal'),('feature','evolve_health_schedule'),('feature','evolve_academy_progress'),('feature','evolve_business_announcements'),('feature','evolve_announcement_audit'),
('sanctuary','evolve_companions'),('sanctuary','evolve_sanctuary_inventory'),('sanctuary','evolve_coin_ledger'),('sanctuary','evolve_shop_owned'),('sanctuary','evolve_sanctuary_preferences'),('sanctuary','evolve_sanctuary_discoveries'),('media','evolve_articles'),('media','evolve_article_bookmarks'),('media','evolve_media_playback'))
select group_name,table_name,to_regclass('public.'||table_name) is not null as already_exists from expected order by group_name,table_name;
-- Existing required helpers. Inspect signatures and grants separately.
select to_regprocedure('public.evolve_wellness_allowed()') is not null as wellness_helper_exists,to_regprocedure('public.evolve_is_admin()') is not null as admin_helper_exists;

-- Existing media columns and pending additions; any partial installation requires review.
select table_name,column_name,data_type from information_schema.columns where table_schema='public' and table_name in ('evolve_member_content','evolve_content_progress','evolve_articles') order by table_name,ordinal_position;
select to_regprocedure('public.evolve_media_engagement_summary()') as media_reporting_function;
