begin;
drop policy if exists "private session request" on public.evolve_private_sessions;
revoke insert on public.evolve_private_sessions from authenticated;
commit;