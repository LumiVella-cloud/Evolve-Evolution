begin;
alter table public.evolve_member_content add column collection_name text check(char_length(collection_name)<=120), add column episode_number integer check(episode_number between 1 and 10000);
create table public.evolve_media_playback(user_id uuid not null default auth.uid() references auth.users on delete cascade,content_id uuid not null references public.evolve_member_content(id) on delete cascade,position_seconds integer not null check(position_seconds between 0 and 864000),updated_at timestamptz not null default now(),primary key(user_id,content_id));
alter table public.evolve_media_playback enable row level security;
revoke all on public.evolve_media_playback from public,anon,authenticated;
grant select,insert,update,delete on public.evolve_media_playback to authenticated;
create policy own_playback on public.evolve_media_playback for all to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed()) with check(user_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_member_content c where c.id=content_id and c.published and c.media_type in ('video','audio')));
commit;