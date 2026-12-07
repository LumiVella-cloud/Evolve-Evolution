begin;
create table public.evolve_me_read_receipts(user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,message_id uuid not null references public.evolve_me_messages(id) on delete cascade,read_at timestamptz not null default now(),primary key(user_id,message_id));
alter table public.evolve_me_read_receipts enable row level security;
revoke all on public.evolve_me_read_receipts from public,anon,authenticated;
grant select on public.evolve_me_read_receipts to authenticated;
grant insert(message_id) on public.evolve_me_read_receipts to authenticated;
create policy me_receipt_read on public.evolve_me_read_receipts for select to authenticated using(user_id=auth.uid());
create policy me_receipt_insert on public.evolve_me_read_receipts for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.evolve_me_messages m where m.id=message_id and m.sender_id<>auth.uid()));
create index me_messages_thread_date on public.evolve_me_messages(coach_id,client_id,created_at desc);
create function public.evolve_me_unread_count() returns bigint language sql stable security invoker set search_path='' as $$ select count(*) from public.evolve_me_messages m where m.sender_id<>auth.uid() and (m.client_id=auth.uid() or m.coach_id=auth.uid()) and not exists(select 1 from public.evolve_me_read_receipts r where r.user_id=auth.uid() and r.message_id=m.id) $$;
revoke all on function public.evolve_me_unread_count() from public,anon,authenticated;
grant execute on function public.evolve_me_unread_count() to authenticated;
-- Separate, capped coaching reward; same wallet lock as the existing coin system.
create function public.evolve_me_claim_learning_coins() returns integer language plpgsql security definer set search_path='' as $$ declare u uuid:=auth.uid(); balance integer; begin if u is null or not public.evolve_wellness_allowed() then raise exception 'Access required'; end if; perform pg_advisory_xact_lock(hashtextextended(u::text,0)); insert into public.evolve_coin_ledger(user_id,event_key,coins) select u,'me-learning:'||current_date::text,10 where exists(select 1 from public.evolve_me_learning_progress p join public.evolve_me_learning l on l.id=p.learning_id where p.user_id=u and p.completed_at::date=current_date and l.published and l.kind in ('lesson','challenge','self_love')) on conflict do nothing; select coalesce(sum(coins),0)::integer into balance from public.evolve_coin_ledger where user_id=u; return balance; end $$;
revoke all on function public.evolve_me_claim_learning_coins() from public,anon,authenticated;
grant execute on function public.evolve_me_claim_learning_coins() to authenticated;
commit;