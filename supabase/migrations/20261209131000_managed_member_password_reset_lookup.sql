begin;
create function public.evolve_managed_member_for_reset(p_username text) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare account uuid;
begin
 if not public.evolve_is_admin() then raise exception 'Administrator access required'; end if;
 select u.id into account from auth.users u
 where u.email=lower(btrim(p_username))||'@member-login.invalid'
 and u.raw_app_meta_data->>'managed_member'='true' and u.id<>auth.uid();
 return account;
end $$;
revoke execute on function public.evolve_managed_member_for_reset(text) from public,anon;
grant execute on function public.evolve_managed_member_for_reset(text) to authenticated;
commit;