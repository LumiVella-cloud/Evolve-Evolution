begin;
alter table public.evolve_me_media add column client_id uuid references auth.users(id) on delete cascade;
alter table public.evolve_me_media add column audience text not null default 'members';
alter table public.evolve_me_media add constraint evolve_me_media_audience_check check(
 (audience='members' and client_id is null) or (audience='client' and client_id is not null));

create function public.evolve_me_media_can_read(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.evolve_me_media m
 where m.object_path=p_path and m.published and public.evolve_me_publisher_active(m.coach_id)
 and ((m.audience='members' and public.evolve_wellness_allowed()) or
 (m.audience='client' and public.evolve_me_active_pair(m.coach_id,m.client_id))))
$$;
revoke all on function public.evolve_me_media_can_read(text) from public,anon;
grant execute on function public.evolve_me_media_can_read(text) to authenticated;

alter policy me_media_read on public.evolve_me_media using(
 (coach_id=auth.uid() and public.evolve_me_is_coach()) or public.evolve_me_media_can_read(object_path));
create policy "M.E media audience boundary" on public.evolve_me_media as restrictive for select to authenticated
 using((coach_id=auth.uid() and public.evolve_me_is_coach()) or public.evolve_me_is_owner() or public.evolve_me_media_can_read(object_path));
alter policy me_media_insert on public.evolve_me_media with check(
 coach_id=auth.uid() and public.evolve_me_is_coach() and not published
 and (audience='members' or public.evolve_me_can_coach(coach_id,client_id)));
alter policy me_media_update on public.evolve_me_media with check(
 coach_id=auth.uid() and public.evolve_me_is_coach()
 and (audience='members' or not published or public.evolve_me_can_coach(coach_id,client_id)));

alter policy me_media_object_read on storage.objects using(
 bucket_id='evolve-me-media' and (((storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach())
 or public.evolve_me_media_can_read(name)));
create policy "Restrict M.E media object reads" on storage.objects as restrictive for select to authenticated using(
 bucket_id<>'evolve-me-media' or ((storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach())
 or public.evolve_me_media_can_read(name));
create policy "Restrict M.E media object uploads" on storage.objects as restrictive for insert to authenticated with check(
 bucket_id<>'evolve-me-media' or ((storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach()));
create policy "Restrict M.E media object deletion" on storage.objects as restrictive for delete to authenticated using(
 bucket_id<>'evolve-me-media' or ((storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach()
 and not exists(select 1 from public.evolve_me_media m where m.object_path=objects.name and m.published)));
create policy "Protect M.E media object paths" on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'evolve-me-media') with check(bucket_id<>'evolve-me-media');
create policy "Block anonymous M.E media files" on storage.objects as restrictive for all to anon
 using(bucket_id<>'evolve-me-media') with check(bucket_id<>'evolve-me-media');
commit;