-- Draft: install only after review. Virtual currency has no cash value.
begin;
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
commit;
