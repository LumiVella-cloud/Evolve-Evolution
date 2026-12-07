-- Development migration: apply only after approval.
begin;
create table public.evolve_food_request_budget (
 provider text primary key check(provider in ('off_search','off_barcode','usda')),
 requests_at timestamptz[] not null default '{}'
);
alter table public.evolve_food_request_budget enable row level security;
revoke all on public.evolve_food_request_budget from public,anon,authenticated;
create function public.evolve_food_take_budget(p_provider text) returns boolean
language plpgsql security definer set search_path='' as $$
declare lim integer; span interval; recent timestamptz[]; t timestamptz;
begin
case p_provider when 'off_search' then lim:=8; span:=interval '1 minute';
when 'off_barcode' then lim:=12; span:=interval '1 minute';
when 'usda' then lim:=800; span:=interval '1 hour';
else return false; end case;
insert into public.evolve_food_request_budget(provider) values(p_provider) on conflict do nothing;
select requests_at into recent from public.evolve_food_request_budget where provider=p_provider for update;
t:=clock_timestamp();
select coalesce(array_agg(x),'{}'::timestamptz[]) into recent from unnest(recent) x where x>t-span;
if cardinality(recent)>=lim then return false; end if;
update public.evolve_food_request_budget set requests_at=array_append(recent,t) where provider=p_provider;
return true;
end $$;
revoke all on function public.evolve_food_take_budget(text) from public,anon,authenticated;
grant execute on function public.evolve_food_take_budget(text) to service_role;
commit;
