create or replace function public.evolve_admin_confirm_online_group_payment(p_booking uuid) returns void
language plpgsql security definer set search_path='' as $$
declare b public.evolve_online_group_bookings%rowtype; s public.evolve_online_group_classes%rowtype; target_session uuid; occupied bigint;
begin
 if not public.evolve_is_admin() then raise exception 'Administrator access required'; end if;
 select session_id into target_session from public.evolve_online_group_bookings where id=p_booking;
 if not found then raise exception 'Payment request is unavailable'; end if;
 -- Use the same lock order as evolve_online_group_request.
 select * into s from public.evolve_online_group_classes where id=target_session for update;
 if not found or not s.active or s.starts_at<=now() then raise exception 'Class is unavailable'; end if;
 select * into b from public.evolve_online_group_bookings where id=p_booking and session_id=target_session for update;
 if not found or b.status<>'awaiting_payment' or b.payment_status<>'pending' then raise exception 'Payment request is no longer awaiting confirmation'; end if;
 select count(*) into occupied from public.evolve_online_group_bookings
  where session_id=b.session_id and id<>b.id
  and ((status='booked' and payment_status='paid') or (status='awaiting_payment' and requested_at>now()-interval '30 minutes'));
 if occupied>=s.capacity then raise exception 'No place remains; do not confirm this payment until the client has been refunded or moved'; end if;
 update public.evolve_online_group_bookings set status='booked',payment_status='paid',paid_at=now() where id=b.id;
end $$;