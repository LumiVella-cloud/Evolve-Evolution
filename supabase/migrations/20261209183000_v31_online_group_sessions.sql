begin;

create table public.evolve_online_group_classes (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(trim(title)) between 1 and 120),
 description text not null default '' check (char_length(description) <= 2000),
 trainer_id uuid not null references auth.users(id),
 trainer_name text not null check (char_length(trim(trainer_name)) between 1 and 120),
 starts_at timestamptz not null,
 duration_minutes integer not null check (duration_minutes between 5 and 480),
 capacity integer not null check (capacity between 1 and 500),
 price_cents integer not null check (price_cents > 0),
 payment_url text not null check (payment_url ~ '^https://'),
 platform text not null check (platform in ('zoom','whatsapp')),
 join_url text not null check (join_url ~ '^https://'),
 active boolean not null default true,
 created_at timestamptz not null default now()
);

create table public.evolve_online_group_bookings (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.evolve_online_group_classes(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 phone text not null check (char_length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 16),
 status text not null default 'awaiting_payment' check (status in ('awaiting_payment','booked','cancelled')),
 payment_status text not null default 'pending' check (payment_status in ('pending','paid','refunded')),
 requested_at timestamptz not null default now(),
 paid_at timestamptz,
 unique(session_id,member_id)
);

alter table public.evolve_online_group_classes enable row level security;
alter table public.evolve_online_group_bookings enable row level security;
revoke all on public.evolve_online_group_classes,public.evolve_online_group_bookings from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_online_group_classes to authenticated;
grant select on public.evolve_online_group_bookings to authenticated;

create policy "admin manage online group classes" on public.evolve_online_group_classes
 for all to authenticated using (public.evolve_is_admin()) with check (public.evolve_is_admin());
create policy "assigned trainer read online group classes" on public.evolve_online_group_classes
 for select to authenticated using (
  trainer_id=auth.uid()
  and coalesce(auth.jwt()->>'aal','')='aal2'
  and exists(select 1 from public.evolve_staff_roles r where r.user_id=auth.uid() and r.role='trainer')
);
create policy "admin read online group bookings" on public.evolve_online_group_bookings
 for select to authenticated using (public.evolve_is_admin());
create policy "member read own online group bookings" on public.evolve_online_group_bookings
 for select to authenticated using (member_id=auth.uid());
create policy "assigned trainer read paid online group roster" on public.evolve_online_group_bookings
 for select to authenticated using (
  status='booked' and payment_status='paid'
  and coalesce(auth.jwt()->>'aal','')='aal2'
  and exists(select 1 from public.evolve_staff_roles r where r.user_id=auth.uid() and r.role='trainer')
  and exists(select 1 from public.evolve_online_group_classes s where s.id=session_id and s.trainer_id=auth.uid())
);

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
  mine.status,mine.phone,
  case when mine.status='awaiting_payment' then s.payment_url else null end,
  case when mine.status='booked' and mine.payment_status='paid' then s.join_url else null end
 from public.evolve_online_group_classes s
 left join public.evolve_online_group_bookings b on b.session_id=s.id
 left join public.evolve_online_group_bookings mine on mine.session_id=s.id and mine.member_id=auth.uid()
 where s.active and s.starts_at>now()
 group by s.id,mine.status,mine.phone,mine.payment_status
 order by s.starts_at limit 200;
end $$;

create or replace function public.evolve_online_group_request(p_session uuid,p_phone text)
returns table(booking_id uuid,payment_url text,booking_status text)
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.evolve_online_group_classes%rowtype; b public.evolve_online_group_bookings%rowtype; occupied bigint;
begin
 if u is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 if char_length(regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')) not between 7 and 16 then raise exception 'Enter a valid phone number'; end if;
 select * into s from public.evolve_online_group_classes where id=p_session for update;
 if not found or not s.active or s.starts_at<=now() then raise exception 'Class unavailable'; end if;
 select * into b from public.evolve_online_group_bookings where session_id=p_session and member_id=u for update;
 if found and b.status='booked' and b.payment_status='paid' then raise exception 'You already have a confirmed place'; end if;
 select count(*) into occupied from public.evolve_online_group_bookings
  where session_id=p_session and member_id<>u
  and ((status='booked' and payment_status='paid') or (status='awaiting_payment' and requested_at>now()-interval '30 minutes'));
 if occupied>=s.capacity then raise exception 'No payment holds are available for this class'; end if;
 if found then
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
 if b.requested_at<=now()-interval '30 minutes' then raise exception 'Payment hold expired; verify availability before refunding or contacting the client'; end if;
 select * into s from public.evolve_online_group_classes where id=b.session_id for update;
 if not found or not s.active or s.starts_at<=now() then raise exception 'Class is unavailable'; end if;
 select count(*) into occupied from public.evolve_online_group_bookings
  where session_id=b.session_id and id<>b.id
  and ((status='booked' and payment_status='paid') or (status='awaiting_payment' and requested_at>now()-interval '30 minutes'));
 if occupied>=s.capacity then raise exception 'No place remains; do not confirm this payment until the client has been refunded or moved'; end if;
 update public.evolve_online_group_bookings set status='booked',payment_status='paid',paid_at=now() where id=b.id;
end $$;

revoke all on function public.evolve_online_group_catalog() from public,anon,authenticated;
revoke all on function public.evolve_online_group_request(uuid,text) from public,anon,authenticated;
revoke all on function public.evolve_admin_confirm_online_group_payment(uuid) from public,anon,authenticated;
grant execute on function public.evolve_online_group_catalog(),public.evolve_online_group_request(uuid,text),public.evolve_admin_confirm_online_group_payment(uuid) to authenticated;

commit;