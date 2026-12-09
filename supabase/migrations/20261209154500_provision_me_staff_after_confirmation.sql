begin;
drop trigger evolve_provision_me_staff_coach on auth.users;
create trigger evolve_provision_me_staff_coach after insert or update of email_confirmed_at on auth.users
 for each row when (new.email_confirmed_at is not null
   and new.raw_app_meta_data->>'member_profile_type'='me_staff'
   and new.raw_app_meta_data->>'managed_member'='true'
   and new.email like '%@member-login.invalid')
 execute function public.evolve_provision_me_staff_coach();

insert into public.evolve_me_coaches(user_id,active)
select id,true from auth.users
where raw_app_meta_data->>'member_profile_type'='me_staff'
 and raw_app_meta_data->>'managed_member'='true'
 and email_confirmed_at is not null and email like '%@member-login.invalid'
on conflict(user_id) do nothing;
commit;