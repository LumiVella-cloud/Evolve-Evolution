begin;
alter table public.evolve_me_media add constraint me_media_owner_path
 check(split_part(object_path,'/',1)=coach_id::text);
create unique index if not exists me_media_unique_object_path on public.evolve_me_media(object_path);
commit;