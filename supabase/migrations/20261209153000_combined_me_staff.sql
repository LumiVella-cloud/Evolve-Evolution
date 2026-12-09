begin;
create function public.evolve_provision_me_staff_coach() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'member_profile_type'='me_staff'
   and new.raw_app_meta_data->>'managed_member'='true'
   and new.email_confirmed_at is not null
   and new.email like '%@member-login.invalid' then
  insert into public.evolve_me_coaches(user_id,active) values(new.id,true)
  on conflict(user_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function public.evolve_provision_me_staff_coach() from public,anon,authenticated;
create trigger evolve_provision_me_staff_coach after insert on auth.users
 for each row execute function public.evolve_provision_me_staff_coach();

create or replace function public.evolve_me_course_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select case raw_app_meta_data->>'member_profile_type'
   when 'me_admin' then true
   when 'me_staff' then public.evolve_me_is_coach()
   else false
 end from auth.users where id=auth.uid() and email_confirmed_at is not null),false)
 or coalesce(public.evolve_is_admin(),false)
$$;
commit;