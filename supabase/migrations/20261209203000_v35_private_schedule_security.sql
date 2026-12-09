begin;

drop policy if exists "verified account required" on public.evolve_private_sessions;

drop policy if exists "assigned trainer read online group classes" on public.evolve_online_group_classes;
create policy "assigned provider read online group classes" on public.evolve_online_group_classes
 for select to authenticated using (
  trainer_id=auth.uid() and public.evolve_is_provider(trainer_id)
);

drop policy if exists "assigned trainer read paid online group roster" on public.evolve_online_group_bookings;
create policy "assigned provider read paid online group roster" on public.evolve_online_group_bookings
 for select to authenticated using (
  status='booked' and payment_status='paid'
  and public.evolve_is_provider()
  and exists(select 1 from public.evolve_online_group_classes s where s.id=session_id and s.trainer_id=auth.uid())
);

create or replace function public.evolve_cancel_private(p_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare v_availability uuid;
begin
 if not public.evolve_verified() then raise exception 'Verified account required'; end if;
 update public.evolve_private_sessions set status='cancelled'
 where id=p_id and user_id=auth.uid() and status in ('requested','confirmed') and requested_at>now()
 returning availability_id into v_availability;
 if not found then raise exception 'Session unavailable for cancellation'; end if;
 if v_availability is not null then
  update public.evolve_provider_availability set active=true where id=v_availability and starts_at>now();
 end if;
end $$;

commit;