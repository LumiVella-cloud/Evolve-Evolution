-- DRAFT: use only if none of the six component migrations have been installed.
-- Review in a test database before production. Do not run component migrations afterwards.
begin;
-- companion-adoption
-- Optional additive migration; review and install before enabling cross-device adoption.

create table public.evolve_companions (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 species text not null check(species in ('fox','rabbit','owl','dragon','cat','puppy')),
 name text not null check(length(trim(name)) between 1 and 30),
 pause_mode boolean not null default false,
 adopted_at timestamptz not null default now()
);
alter table public.evolve_companions enable row level security;
revoke all on public.evolve_companions from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_companions to authenticated;
create policy owner_wellness on public.evolve_companions for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());


-- sanctuary-inventory
-- Draft migration. Install after v30-companion-adoption.sql.

create table public.evolve_sanctuary_inventory(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 item_id text not null check(item_id in ('bow','crown','lantern','stars')),
 equipped boolean not null default false,
 primary key(user_id,item_id)
);
alter table public.evolve_sanctuary_inventory enable row level security;
revoke all on public.evolve_sanctuary_inventory from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_sanctuary_inventory to authenticated;
create policy owner_wellness on public.evolve_sanctuary_inventory for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());


-- sanctuary-coins
-- Draft: install only after review. Virtual currency has no cash value.

create table public.evolve_coin_ledger(
 user_id uuid not null references auth.users(id) on delete cascade,
 event_key text not null, coins integer not null check(coins between -1000 and 1000 and coins<>0),
 created_at timestamptz not null default now(),primary key(user_id,event_key)
);
alter table public.evolve_coin_ledger enable row level security;
revoke all on public.evolve_coin_ledger from public,anon,authenticated;
grant select on public.evolve_coin_ledger to authenticated;
create policy owner_read on public.evolve_coin_ledger for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create function public.evolve_claim_daily_coins(p_day date) returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); total integer; 
begin
 if uid is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 if p_day is null or p_day < current_date-1 or p_day > current_date+1 then raise exception 'Invalid day'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 insert into public.evolve_coin_ledger(user_id,event_key,coins)
 select uid, p_day::text||':'||kind, amount from (values
 ('meal',10,exists(select 1 from public.evolve_food_diary where user_id=uid and day=p_day)),
 ('water',10,exists(select 1 from public.evolve_hydration_drinks where user_id=uid and day=p_day)),
 ('movement',20,exists(select 1 from public.evolve_training_sessions where user_id=uid and day=p_day)),
 ('recovery',15,exists(select 1 from public.evolve_wellness_daily where user_id=uid and day=p_day and sleep_hours is not null)),
 ('ritual',5,exists(select 1 from public.evolve_custom_habit_days where user_id=uid and day=p_day)),
 ('journal',10,exists(select 1 from public.evolve_personal_journal where user_id=uid and day=p_day))
 ) as eligible(kind,amount,done) where done on conflict do nothing;
 select coalesce(sum(coins),0)::integer into total from public.evolve_coin_ledger where user_id=uid;
 return total;
end $$;
revoke all on function public.evolve_claim_daily_coins(date) from public,anon,authenticated;
grant execute on function public.evolve_claim_daily_coins(date) to authenticated;


-- sanctuary-shop
-- Draft migration; requires v30-sanctuary-coins.sql. No real money.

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


-- sanctuary-preferences
-- Draft migration; requires sanctuary shop migration.

create table public.evolve_sanctuary_preferences(
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 world text not null default 'home' check(world in ('home','forest','lagoon','orchard','moon','meadow','kingdom')),
 visible_items text[] not null default '{}' check(visible_items <@ array['butterfly','flower','bench','bed','fountain','cottage','tree']::text[] and cardinality(visible_items)<=7)
);
alter table public.evolve_sanctuary_preferences enable row level security;
revoke all on public.evolve_sanctuary_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_sanctuary_preferences to authenticated;
create policy owner_wellness on public.evolve_sanctuary_preferences for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed());


-- sanctuary-discoveries
-- Draft migration; review and test before installation.

create table public.evolve_sanctuary_discoveries(
 user_id uuid not null references auth.users(id) on delete cascade,
 milestone integer not null check(milestone in (10,50,100,250,500,750)),
 discovered_at timestamptz not null default now(),primary key(user_id,milestone)
);
alter table public.evolve_sanctuary_discoveries enable row level security;
revoke all on public.evolve_sanctuary_discoveries from public,anon,authenticated;
grant select on public.evolve_sanctuary_discoveries to authenticated;
create policy owner_read on public.evolve_sanctuary_discoveries for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create function public.evolve_reveal_treasure(p_milestone integer) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); xp bigint;
begin
 if uid is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 if p_milestone is null or p_milestone not in (10,50,100,250,500,750) then raise exception 'Unknown milestone'; end if;
 select count(distinct (d.run_id,d.day_number))*10 into xp from public.evolve_challenge_days d join public.evolve_challenge_runs r on r.id=d.run_id and r.user_id=uid where d.user_id=uid and d.day_number between 1 and r.duration_days and r.start_day+d.day_number-1<=current_date;
 if xp<p_milestone then raise exception 'Milestone not reached'; end if;
 insert into public.evolve_sanctuary_discoveries(user_id,milestone) values(uid,p_milestone) on conflict do nothing;
end $$;
revoke all on function public.evolve_reveal_treasure(integer) from public,anon,authenticated;
grant execute on function public.evolve_reveal_treasure(integer) to authenticated;

commit;
