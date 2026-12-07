begin;
create table public.evolve_food_member_budget(
 user_id uuid primary key references auth.users(id) on delete cascade,
 requests_at timestamptz[] not null default '{}'
);
alter table public.evolve_food_member_budget enable row level security;
revoke all on public.evolve_food_member_budget from public,anon,authenticated;
create function public.evolve_food_take_member_budget(p_user_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare recent timestamptz[]; t timestamptz;
begin
 if p_user_id is null then return false; end if;
 insert into public.evolve_food_member_budget(user_id) values(p_user_id) on conflict do nothing;
 select requests_at into recent from public.evolve_food_member_budget where user_id=p_user_id for update;
 t:=clock_timestamp();
 select coalesce(array_agg(x),'{}'::timestamptz[]) into recent from unnest(recent) x where x>t-interval '1 minute';
 if cardinality(recent)>=5 then return false; end if;
 update public.evolve_food_member_budget set requests_at=array_append(recent,t) where user_id=p_user_id;
 return true;
end $$;
revoke all on function public.evolve_food_take_member_budget(uuid) from public,anon,authenticated;
grant execute on function public.evolve_food_take_member_budget(uuid) to service_role;
commit;
