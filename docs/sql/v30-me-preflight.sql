-- Read-only preflight. No changes to production.
select to_regprocedure('public.evolve_verified()') is not null as verified_ready,
to_regprocedure('public.evolve_is_admin()') is not null as admin_ready,
to_regprocedure('public.evolve_wellness_allowed()') is not null as wellness_ready,
to_regclass('public.evolve_coin_ledger') is not null as wallet_ready,
not exists(select 1 from storage.buckets where id='evolve-me-media') as bucket_available,
(select count(*) from pg_catalog.pg_tables where schemaname='public' and tablename like 'evolve_me_%') as existing_me_tables;
select column_name,data_type from information_schema.columns where table_schema='public' and table_name='evolve_coin_ledger' order by ordinal_position;
