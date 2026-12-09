alter table public.evolve_sanctuary_preferences add column reset_bloom_spot text
 check(reset_bloom_spot in ('entrance','water','grove'));