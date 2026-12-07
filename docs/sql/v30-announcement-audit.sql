begin;
create table public.evolve_announcement_audit(id bigint generated always as identity primary key,actor_id uuid,announcement_id uuid not null,action text not null check(action in ('INSERT','UPDATE','DELETE')),occurred_at timestamptz not null default now());
alter table public.evolve_announcement_audit enable row level security;
revoke all on public.evolve_announcement_audit from public,anon,authenticated;
grant select on public.evolve_announcement_audit to authenticated;
create policy admin_read on public.evolve_announcement_audit for select to authenticated using(public.evolve_is_admin());
create function public.evolve_audit_announcement() returns trigger language plpgsql security definer set search_path='' as $$
begin
if TG_OP='DELETE' then
insert into public.evolve_announcement_audit(actor_id,announcement_id,action) values(auth.uid(),old.id,TG_OP);
return old;
end if;
insert into public.evolve_announcement_audit(actor_id,announcement_id,action) values(auth.uid(),new.id,TG_OP);
return new;
end; $$;
revoke all on function public.evolve_audit_announcement() from public,anon,authenticated;
create trigger evolve_announcement_audit_trigger after insert or update or delete on public.evolve_business_announcements for each row execute function public.evolve_audit_announcement();
commit;