begin;

alter table public.evolve_staff_roles drop constraint evolve_staff_roles_role_check;
alter table public.evolve_staff_roles add constraint evolve_staff_roles_role_check
 check(role in ('trainer','coach','nutritionist','admin'));

create table public.evolve_provider_availability (
 id uuid primary key default gen_random_uuid(),
 provider_id uuid not null references auth.users(id) on delete cascade,
 provider_name text not null check(char_length(trim(provider_name)) between 1 and 120),
 service_type text not null check(char_length(trim(service_type)) between 1 and 120),
 starts_at timestamptz not null,
 duration_minutes integer not null check(duration_minutes between 5 and 480),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(provider_id,starts_at)
);
alter table public.evolve_private_sessions
 add column if not exists availability_id uuid references public.evolve_provider_availability(id),
 add column if not exists provider_id uuid references auth.users(id),
 add column if not exists provider_name text;
create unique index if not exists evolve_private_active_slot_unique
 on public.evolve_private_sessions(availability_id)
 where availability_id is not null and status in ('requested','confirmed');

create or replace function public.evolve_is_provider(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path='' as $$
 select p_user=auth.uid()
 and coalesce(auth.jwt()->>'aal','')='aal2'
 and exists(select 1 from public.evolve_staff_roles r where r.user_id=p_user and r.role in ('trainer','coach','nutritionist'))
$$;
revoke all on function public.evolve_is_provider(uuid) from public,anon,authenticated;
grant execute on function public.evolve_is_provider(uuid) to authenticated;

create or replace function public.evolve_admin_providers()
returns table(id uuid,email text,provider_role text)
language plpgsql security definer set search_path='' as $$
begin
 if not public.evolve_is_admin() then raise exception 'Admin required'; end if;
 return query select u.id,u.email::text,r.role from auth.users u join public.evolve_staff_roles r on r.user_id=u.id
 where u.email_confirmed_at is not null and r.role in ('trainer','coach','nutritionist') order by u.email;
end $$;
revoke all on function public.evolve_admin_providers() from public,anon,authenticated;
grant execute on function public.evolve_admin_providers() to authenticated;

create or replace function public.evolve_admin_provider_role(p_user uuid,p_role text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.evolve_is_admin() then raise exception 'Admin required'; end if;
 if p_role is null or p_role='' then
  delete from public.evolve_staff_roles where user_id=p_user and role in ('trainer','coach','nutritionist');
 elsif p_role not in ('trainer','coach','nutritionist') then
  raise exception 'Choose trainer, coach, nutritionist, or remove provider role';
 else
  if not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'Verified member not found'; end if;
  insert into public.evolve_staff_roles(user_id,role) values(p_user,p_role)
  on conflict(user_id) do update set role=excluded.role
  where public.evolve_staff_roles.role in ('trainer','coach','nutritionist');
  if not found and exists(select 1 from public.evolve_staff_roles where user_id=p_user and role='admin') then raise exception 'Administrator role cannot be replaced'; end if;
 end if;
end $$;
revoke all on function public.evolve_admin_provider_role(uuid,text) from public,anon,authenticated;
grant execute on function public.evolve_admin_provider_role(uuid,text) to authenticated;

alter table public.evolve_provider_availability enable row level security;
revoke all on public.evolve_provider_availability from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_provider_availability to authenticated;
create policy "admin manages provider availability" on public.evolve_provider_availability
 for all to authenticated using(public.evolve_is_admin()) with check(public.evolve_is_admin());
create policy "provider manages own open availability" on public.evolve_provider_availability
 for all to authenticated
 using(public.evolve_is_provider(provider_id) and active and starts_at>now()
  and not exists(select 1 from public.evolve_private_sessions ps where ps.availability_id=id and ps.status in ('requested','confirmed')))
 with check(public.evolve_is_provider(provider_id) and provider_id=auth.uid() and starts_at>now());

create policy "assigned provider reads private requests" on public.evolve_private_sessions
 for select to authenticated using(provider_id=auth.uid() and public.evolve_is_provider(provider_id));

drop policy if exists "private session request" on public.evolve_private_sessions;
revoke insert on public.evolve_private_sessions from authenticated;
grant select,update on public.evolve_private_sessions to authenticated;

create or replace function public.evolve_private_available_slots()
returns table(id uuid,service_type text,provider_name text,starts_at timestamptz,duration_minutes integer)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 return query select a.id,a.service_type,a.provider_name,a.starts_at,a.duration_minutes
 from public.evolve_provider_availability a
 where a.active and a.starts_at>now()
 and not exists(select 1 from public.evolve_private_sessions ps where ps.availability_id=a.id and ps.status in ('requested','confirmed'))
 order by a.starts_at limit 200;
end $$;

create or replace function public.evolve_request_private_slot(p_availability uuid,p_phone text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); a public.evolve_provider_availability%rowtype; result_id uuid;
begin
 if u is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 if char_length(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')) not between 7 and 16 then raise exception 'Enter a valid phone number'; end if;
 select * into a from public.evolve_provider_availability where id=p_availability and active for update;
 if not found or a.starts_at<=now() then raise exception 'That time is no longer available'; end if;
 if exists(select 1 from public.evolve_private_sessions where availability_id=a.id and status in ('requested','confirmed')) then raise exception 'That time has just been taken'; end if;
 insert into public.evolve_private_sessions(user_id,service,requested_at,status,payment_status,price_cents,phone,payment_url,availability_id,provider_id,provider_name)
 values(u,a.service_type,a.starts_at,'requested','unpaid',25000,trim(p_phone),null,a.id,a.provider_id,a.provider_name)
 returning id into result_id;
 update public.evolve_provider_availability set active=false where id=a.id;
 return result_id;
end $$;

create or replace function public.evolve_provider_confirm_private(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.evolve_is_provider() then raise exception 'Authorised provider access required'; end if;
 update public.evolve_private_sessions set status='confirmed'
 where id=p_id and provider_id=auth.uid() and status='requested' and payment_status='paid' and payment_url is not null;
 if not found then raise exception 'Confirm only a paid request assigned to you'; end if;
end $$;

create or replace function public.evolve_provider_decline_private(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if not public.evolve_is_provider() then raise exception 'Authorised provider access required'; end if;
 update public.evolve_private_sessions set status='declined'
 where id=p_id and provider_id=auth.uid() and status='requested'
 returning availability_id into v_id;
 if not found then raise exception 'Request is no longer awaiting provider confirmation'; end if;
 if v_id is not null then update public.evolve_provider_availability set active=true where id=v_id and starts_at>now(); end if;
end $$;

revoke all on function public.evolve_private_available_slots() from public,anon,authenticated;
revoke all on function public.evolve_request_private_slot(uuid,text) from public,anon,authenticated;
revoke all on function public.evolve_provider_confirm_private(uuid) from public,anon,authenticated;
revoke all on function public.evolve_provider_decline_private(uuid) from public,anon,authenticated;
grant execute on function public.evolve_private_available_slots(),public.evolve_request_private_slot(uuid,text),public.evolve_provider_confirm_private(uuid),public.evolve_provider_decline_private(uuid) to authenticated;

commit;