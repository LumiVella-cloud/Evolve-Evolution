-- Read-only launch inventory. Does not install or modify anything.
with expected(name) as (values
('evolve_me_coaches'),('evolve_me_assignments'),('evolve_me_programmes'),('evolve_me_messages'),('evolve_me_media'),('evolve_me_owners'),('evolve_me_tasks'),('evolve_me_appointments'),('evolve_me_learning'),('evolve_me_learning_progress'),('evolve_me_read_receipts'),
('evolve_food_diary'),('evolve_training_sessions'),('evolve_training_sets'),('evolve_wellness_daily'),('evolve_hydration_drinks'),('evolve_personal_events'),('evolve_personal_journal'),('evolve_coin_ledger'),('evolve_academy_progress'),('evolve_enquiries'),('evolve_privacy_events'))
select e.name, c.oid is not null as installed, coalesce(c.relrowsecurity,false) as rls_enabled
from expected e left join pg_namespace n on n.nspname='public'
left join pg_class c on c.relnamespace=n.oid and c.relname=e.name and c.relkind in ('r','p')
order by e.name;
-- Inventory optional media/announcement migrations separately; review names against migration files.
select tablename,rowsecurity from pg_tables where schemaname='public' and (tablename like 'evolve_media%' or tablename like 'evolve%announcement%') order by tablename;
