-- Read-only check: all expected pending tables must be absent before running combined installers.
with expected(group_name,table_name) as (values
('feature','evolve_saved_programmes'),('feature','evolve_cardio_sessions'),('feature','evolve_grocery_items'),('feature','evolve_restoration_sessions'),('feature','evolve_health_journal'),('feature','evolve_health_schedule'),('feature','evolve_academy_progress'),('feature','evolve_business_announcements'),('feature','evolve_announcement_audit'),
('sanctuary','evolve_companions'),('sanctuary','evolve_sanctuary_inventory'),('sanctuary','evolve_coin_ledger'),('sanctuary','evolve_shop_owned'),('sanctuary','evolve_sanctuary_preferences'),('sanctuary','evolve_sanctuary_discoveries'))
select group_name,table_name,to_regclass('public.'||table_name) is not null as already_exists from expected order by group_name,table_name;
-- Existing required helpers. Inspect signatures and grants separately.
select to_regprocedure('public.evolve_wellness_allowed()') is not null as wellness_helper_exists,to_regprocedure('public.evolve_is_admin()') is not null as admin_helper_exists;
