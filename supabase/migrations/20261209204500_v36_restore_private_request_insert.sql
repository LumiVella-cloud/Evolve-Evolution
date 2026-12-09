begin;
grant insert on public.evolve_private_sessions to authenticated;
drop policy if exists "private session request" on public.evolve_private_sessions;
create policy "private session request" on public.evolve_private_sessions
 for insert to authenticated with check (
  user_id=auth.uid() and public.evolve_verified() and requested_at>now()
 );
commit;