begin;
do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.evolve_private_sessions'::regclass and conname='evolve_private_confirmation_requires_payment_link') then
  alter table public.evolve_private_sessions add constraint evolve_private_confirmation_requires_payment_link
   check(status<>'confirmed' or (payment_status='paid' and payment_url is not null));
 end if;
end $$;
commit;