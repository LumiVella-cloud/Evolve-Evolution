-- Read-only: inspect actual consent gate and event schema, no personal records.
select pg_get_functiondef('public.evolve_wellness_allowed()'::regprocedure) as wellness_gate;
select column_name,data_type from information_schema.columns where table_schema='public' and table_name='evolve_privacy_events' order by ordinal_position;
