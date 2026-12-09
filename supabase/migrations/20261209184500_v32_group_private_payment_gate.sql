begin;

alter table public.evolve_private_sessions
 add column if not exists phone text,
 add column if not exists payment_url text;
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.evolve_private_sessions'::regclass and conname='evolve_private_payment_url_https') then
  alter table public.evolve_private_sessions add constraint evolve_private_payment_url_https check(payment_url is null or payment_url ~ '^https://');
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.evolve_private_sessions'::regclass and conname='evolve_private_confirmation_requires_payment') then
  alter table public.evolve_private_sessions add constraint evolve_private_confirmation_requires_payment check(status<>'confirmed' or payment_status='paid');
 end if;
end $$;

create or replace function public.evolve_online_group_catalog()
returns table(
 id uuid,title text,description text,trainer_name text,starts_at timestamptz,
 duration_minutes integer,capacity integer,price_cents integer,platform text,
 spaces bigint,my_status text,my_phone text,payment_url text,join_url text
)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.evolve_verified() then
  raise exception 'Verified member access required';
 end if;
 return query
 select s.id,s.title,s.description,s.trainer_name,s.starts_at,s.duration_minutes,s.capacity,s.price_cents,s.platform,
  greatest(0::bigint,s.capacity::bigint-count(b.id) filter(where
    (b.status='booked' and b.payment_status='paid')
    or (b.status='awaiting_payment' and b.requested_at>now()-interval '30 minutes')
  )),
  case when mine.status='awaiting_payment' and mine.requested_at<=now()-interval '30 minutes' then 'payment_expired' else mine.status end,
  mine.phone,
  case when mine.status='awaiting_payment' and mine.requested_at>now()-interval '30 minutes' then s.payment_url else null end,
  case when mine.status='booked' and mine.payment_status='paid' then s.join_url else null end
 from public.evolve_online_group_classes s
 left join public.evolve_online_group_bookings b on b.session_id=s.id
 left join public.evolve_online_group_bookings mine on mine.session_id=s.id and mine.member_id=auth.uid()
 where s.active and s.starts_at>now()
 group by s.id,mine.status,mine.requested_at,mine.phone,mine.payment_status
 order by s.starts_at limit 200;
end $$;

create or replace function public.evolve_online_group_request(p_session uuid,p_phone text)
returns table(booking_id uuid,payment_url text,booking_status text)
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.evolve_online_group_classes%rowtype; b public.evolve_online_group_bookings%rowtype; occupied bigint; has_booking boolean:=false;
begin
 if u is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 if char_length(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')) not between 7 and 16 then raise exception 'Enter a valid phone number'; end if;
 select * into s from public.evolve_online_group_classes where id=p_session for update;
 if not found or not s.active or s.starts_at<=now() then raise exception 'Class unavailable'; end if;
 select * into b from public.evolve_online_group_bookings where session_id=p_session and member_id=u for update;
 has_booking:=found;
 if has_booking and b.status='booked' and b.payment_status='paid' then raise exception 'You already have a confirmed place'; end if;
 select count(*) into occupied from public.evolve_online_group_bookings
  where session_id=p_session and member_id<>u
  and ((status='booked' and payment_status='paid') or (status='awaiting_payment' and requested_at>now()-interval '30 minutes'));
 if occupied>=s.capacity then raise exception 'No payment holds are available for this class'; end if;
 if has_booking then
  update public.evolve_online_group_bookings set phone=trim(p_phone),status='awaiting_payment',payment_status='pending',requested_at=now(),paid_at=null
   where id=b.id returning * into b;
 else
  insert into public.evolve_online_group_bookings(session_id,member_id,phone)
   values(p_session,u,trim(p_phone)) returning * into b;
 end if;
 return query select b.id,s.payment_url,b.status;
end $$;

create or replace function public.evolve_admin_confirm_online_group_payment(p_booking uuid)
returns void language plpgsql security definer set search_path='' as $$
declare b public.evolve_online_group_bookings%rowtype; s public.evolve_online_group_classes%rowtype; occupied bigint;
begin
 if not public.evolve_is_admin() then raise exception 'Administrator access required'; end if;
 select * into b from public.evolve_online_group_bookings where id=p_booking for update;
 if not found or b.status<>'awaiting_payment' or b.payment_status<>'pending' then raise exception 'Payment request is no longer awaiting confirmation'; end if;
 select * into s from public.evolve_online_group_classes where id=b.session_id for update;
 if not found or not s.active or s.starts_at<=now() then raise exception 'Class is unavailable'; end if;
 select count(*) into occupied from public.evolve_online_group_bookings
  where session_id=b.session_id and id<>b.id
  and ((status='booked' and payment_status='paid') or (status='awaiting_payment' and requested_at>now()-interval '30 minutes'));
 if occupied>=s.capacity then raise exception 'No place remains; do not confirm this payment until the client has been refunded or moved'; end if;
 update public.evolve_online_group_bookings set status='booked',payment_status='paid',paid_at=now() where id=b.id;
end $$;

create or replace function public.evolve_admin_cancel_online_group_request(p_booking uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.evolve_is_admin() then raise exception 'Administrator access required'; end if;
 update public.evolve_online_group_bookings set status='cancelled'
  where id=p_booking and status='awaiting_payment' and payment_status='pending';
 if not found then raise exception 'Payment request is no longer pending'; end if;
end $$;

revoke all on function public.evolve_online_group_catalog() from public,anon,authenticated;
revoke all on function public.evolve_online_group_request(uuid,text) from public,anon,authenticated;
revoke all on function public.evolve_admin_confirm_online_group_payment(uuid) from public,anon,authenticated;
revoke all on function public.evolve_admin_cancel_online_group_request(uuid) from public,anon,authenticated;
grant execute on function public.evolve_online_group_catalog(),public.evolve_online_group_request(uuid,text),public.evolve_admin_confirm_online_group_payment(uuid),public.evolve_admin_cancel_online_group_request(uuid) to authenticated;

commit;