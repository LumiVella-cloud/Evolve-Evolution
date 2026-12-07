-- Align existing M.E assigned coaching with the deployed wellness gate.
-- No new declarations, tables, data deletion or payment changes.
begin;
do $$ begin
if to_regprocedure('public.evolve_me_can_coach(uuid,uuid)') is null or to_regprocedure('public.evolve_wellness_allowed()') is null then raise exception 'Required functions missing'; end if;
if position('2026-11-v20c-draft' in pg_get_functiondef('public.evolve_wellness_allowed()'::regprocedure))=0 then raise exception 'Consent version changed; review required'; end if;
end $$;
create or replace function public.evolve_me_can_coach(p_coach uuid,p_client uuid)
returns boolean language sql stable security definer set search_path='' as $$
select coalesce(p_coach=auth.uid(),false)
and public.evolve_me_is_coach()
and exists(select 1 from public.evolve_me_assignments a where a.coach_id=p_coach and a.client_id=p_client and a.active)
and exists(select 1 from auth.users u where u.id=p_client and u.email_confirmed_at is not null)
and not exists (
 select 1 from (values ('legal'),('adult'),('wellness')) as required(kind)
 where (select e.accepted from public.evolve_privacy_events e where e.user_id=p_client and e.kind=required.kind and e.version='2026-11-v20c-draft' order by e.id desc limit 1) is distinct from true
);
$$;
revoke all on function public.evolve_me_can_coach(uuid,uuid) from public,anon,authenticated;
grant execute on function public.evolve_me_can_coach(uuid,uuid) to authenticated;
commit;
select position('evolve_privacy_events' in pg_get_functiondef('public.evolve_me_can_coach(uuid,uuid)'::regprocedure))>0 as coach_consent_guard_installed;
