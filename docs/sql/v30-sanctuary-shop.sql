-- Draft migration; requires v30-sanctuary-coins.sql. No real money.
begin;
create table public.evolve_shop_owned(
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null check(item_id in ('butterfly','flower','bench','bed','fountain','cottage','tree')),
 purchased_at timestamptz not null default now(),primary key(user_id,item_id)
);
alter table public.evolve_shop_owned enable row level security;
revoke all on public.evolve_shop_owned from public,anon,authenticated;
grant select on public.evolve_shop_owned to authenticated;
create policy owner_read on public.evolve_shop_owned for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create function public.evolve_buy_sanctuary_item(p_item text) returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cost integer; balance integer;
begin
 if uid is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 cost:=case p_item when 'butterfly' then 50 when 'flower' then 75 when 'bench' then 150 when 'bed' then 200 when 'fountain' then 350 when 'cottage' then 750 when 'tree' then 1000 else null end;
 if cost is null then raise exception 'Unknown item'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 select coalesce(sum(coins),0)::integer into balance from public.evolve_coin_ledger where user_id=uid;
 if exists(select 1 from public.evolve_shop_owned where user_id=uid and item_id=p_item) then return balance; end if;
 if balance<cost then raise exception 'Not enough coins'; end if;
 insert into public.evolve_shop_owned(user_id,item_id) values(uid,p_item);
 insert into public.evolve_coin_ledger(user_id,event_key,coins) values(uid,'shop:'||p_item,-cost);
 return balance-cost;
end $$;
revoke all on function public.evolve_buy_sanctuary_item(text) from public,anon,authenticated;
grant execute on function public.evolve_buy_sanctuary_item(text) to authenticated;
commit;
