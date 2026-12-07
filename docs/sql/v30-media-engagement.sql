begin;
create function public.evolve_media_engagement_summary() returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
begin
if not coalesce(public.evolve_is_admin(),false) then raise exception 'Access denied'; end if;
return jsonb_build_object('favourites',(select count(*) from public.evolve_content_progress p join public.evolve_member_content c on c.id=p.content_id where p.favourite and c.published),'completions',(select count(*) from public.evolve_content_progress p join public.evolve_member_content c on c.id=p.content_id where p.completed and c.published),'article_bookmarks',(select count(*) from public.evolve_article_bookmarks b join public.evolve_articles a on a.id=b.article_id where a.published and (a.publish_at is null or a.publish_at<=now())));
end; $$;
revoke all on function public.evolve_media_engagement_summary() from public,anon,authenticated;
grant execute on function public.evolve_media_engagement_summary() to authenticated;
commit;
-- Install after media combined migration. Counts are current saved marks, not views or unique users.
