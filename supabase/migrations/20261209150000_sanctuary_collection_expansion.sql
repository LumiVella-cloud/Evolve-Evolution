begin;
alter table public.evolve_sanctuary_inventory
 drop constraint evolve_sanctuary_inventory_item_id_check,
 add constraint evolve_sanctuary_inventory_item_id_check check(item_id in ('bow','crown','lantern','stars','seedling','sunstone','moonflower','phoenix','rainbow','dew','sprig','moth','quartz','fern','shell','robin','ivy','opal','fox','orchid','comet','stag','aurora','swan','willow'));
alter table public.evolve_shop_owned
 drop constraint evolve_shop_owned_item_id_check,
 add constraint evolve_shop_owned_item_id_check check(item_id in ('butterfly','flower','bench','bed','fountain','cottage','tree','windchime','pond','greenhouse','gazebo','waterfall','mushroom','pebbles','bee','birdbath','herbbox','stepping','swing','bridge','moonpool','pergola','observatory','pavilion','palace'));
alter table public.evolve_sanctuary_preferences
 drop constraint evolve_sanctuary_preferences_visible_items_check,
 add constraint evolve_sanctuary_preferences_visible_items_check check(visible_items <@ array['butterfly','flower','bench','bed','fountain','cottage','tree','windchime','pond','greenhouse','gazebo','waterfall','mushroom','pebbles','bee','birdbath','herbbox','stepping','swing','bridge','moonpool','pergola','observatory','pavilion','palace'] and cardinality(visible_items)<=25);
create or replace function public.evolve_buy_sanctuary_item(p_item text) returns integer
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cost integer; balance integer;
begin
 if uid is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 cost:=case p_item
 when 'butterfly' then 50
 when 'flower' then 75
 when 'bench' then 150
 when 'bed' then 200
 when 'fountain' then 350
 when 'cottage' then 750
 when 'tree' then 1000
 when 'windchime' then 60
 when 'pond' then 125
 when 'greenhouse' then 275
 when 'gazebo' then 500
 when 'waterfall' then 900
 when 'mushroom' then 35
 when 'pebbles' then 45
 when 'bee' then 85
 when 'birdbath' then 110
 when 'herbbox' then 135
 when 'stepping' then 165
 when 'swing' then 225
 when 'bridge' then 300
 when 'moonpool' then 400
 when 'pergola' then 450
 when 'observatory' then 600
 when 'pavilion' then 800
 when 'palace' then 1200
 end;
 if cost is null then raise exception 'Unknown item'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,0));
 select coalesce(sum(coins),0)::integer into balance from public.evolve_coin_ledger where user_id=uid;
 if exists(select 1 from public.evolve_shop_owned where user_id=uid and item_id=p_item) then return balance; end if;
 if balance<cost then raise exception 'Not enough coins'; end if;
 insert into public.evolve_shop_owned(user_id,item_id) values(uid,p_item);
 insert into public.evolve_coin_ledger(user_id,event_key,coins) values(uid,'shop:'||p_item,-cost);
 return balance-cost;
end $$;
commit;