begin;
alter table public.evolve_me_courses add column listed boolean not null default false;
alter table public.evolve_me_courses add column price_note text not null default '' check(length(price_note)<=180);
create table public.evolve_me_course_bookings (
 course_id uuid not null references public.evolve_me_courses(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now(),
 paid_at timestamptz,
 primary key(course_id,member_id)
);
alter table public.evolve_me_course_bookings enable row level security;
revoke all on public.evolve_me_course_bookings from anon,authenticated;
create function public.evolve_me_course_catalog() returns table
 (id uuid,title text,description text,price_note text,booking_status text)
language sql stable security definer set search_path='' as $$
 select c.id,c.title,c.description,c.price_note,
 case when b.paid_at is not null then 'Payment recorded' when b.member_id is not null then 'Booking requested' end
 from public.evolve_me_courses c
 left join public.evolve_me_course_bookings b on b.course_id=c.id and b.member_id=auth.uid()
 where public.evolve_verified() and (c.listed or b.member_id is not null)
 order by c.title
$$;
create function public.evolve_me_book_course(p_course uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.evolve_verified() then raise exception 'Verified member access required'; end if;
 if not exists(select 1 from public.evolve_me_courses where id=p_course and listed) then raise exception 'Course unavailable'; end if;
 insert into public.evolve_me_course_bookings(course_id,member_id) values(p_course,auth.uid())
 on conflict do nothing;
end $$;
create function public.evolve_me_course_roster(p_course uuid) returns table
 (member_id uuid,display_name text,login text,paid boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.evolve_me_course_admin() then raise exception 'M.E course admin access required'; end if;
 return query select b.member_id,coalesce(u.raw_user_meta_data->>'full_name','Member'),
  coalesce(u.raw_app_meta_data->>'member_username',u.email::text),b.paid_at is not null
 from public.evolve_me_course_bookings b join auth.users u on u.id=b.member_id
 where b.course_id=p_course order by b.requested_at;
end $$;
create function public.evolve_me_record_course_payment(p_course uuid,p_member uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.evolve_me_course_admin() then raise exception 'M.E course admin access required'; end if;
 update public.evolve_me_course_bookings set paid_at=coalesce(paid_at,now())
 where course_id=p_course and member_id=p_member;
 if not found then raise exception 'Booking not found'; end if;
end $$;
create or replace function public.evolve_me_assign_course(p_course uuid,p_login text) returns text
language plpgsql security definer set search_path='' as $$
declare member uuid; code text:=replace(gen_random_uuid()::text,'-',''); login text:=lower(btrim(p_login));
begin
 if not public.evolve_me_course_admin() then raise exception 'M.E course admin access required'; end if;
 select id into member from auth.users where lower(email)=
   case when position('@' in login)>0 then login else login||'@member-login.invalid' end
   and email_confirmed_at is not null;
 if not exists(select 1 from public.evolve_me_course_bookings where course_id=p_course
     and member_id=member and paid_at is not null) then raise exception 'Record payment for this booking before generating a code'; end if;
 insert into public.evolve_me_course_access(course_id,member_id,code_hash)
 values(p_course,member,sha256(convert_to(code,'UTF8')))
 on conflict(course_id,member_id) do update set code_hash=excluded.code_hash;
 return code;
end $$;
grant update(listed,price_note) on public.evolve_me_courses to authenticated;
revoke execute on function public.evolve_me_course_catalog(),public.evolve_me_book_course(uuid),
 public.evolve_me_course_roster(uuid),public.evolve_me_record_course_payment(uuid,uuid) from public,anon;
grant execute on function public.evolve_me_course_catalog(),public.evolve_me_book_course(uuid),
 public.evolve_me_course_roster(uuid),public.evolve_me_record_course_payment(uuid,uuid) to authenticated;
commit;