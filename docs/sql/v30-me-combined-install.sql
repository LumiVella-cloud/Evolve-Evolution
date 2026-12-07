-- M.E consolidated installation. Review before production use.
-- Requires existing Evolution wellness and coin migrations.
-- Do not run individual M.E migrations before or after this file.
begin;
do $$ begin if exists(select 1 from pg_catalog.pg_tables where schemaname='public' and tablename in ('evolve_me_coaches','evolve_me_assignments','evolve_me_programmes','evolve_me_messages','evolve_me_media','evolve_me_owners','evolve_me_tasks','evolve_me_appointments','evolve_me_learning','evolve_me_learning_progress','evolve_me_read_receipts')) then raise exception 'M.E tables already exist; stop and reconcile'; end if; if to_regprocedure('public.evolve_wellness_allowed()') is null or to_regprocedure('public.evolve_verified()') is null or to_regprocedure('public.evolve_is_admin()') is null or to_regclass('public.evolve_coin_ledger') is null or exists(select 1 from storage.buckets where id='evolve-me-media') then raise exception 'Required Evolution migrations missing'; end if; end $$;
-- coaching

-- Independent M.E role; owner provisioning through trusted SQL only for now.
create table public.evolve_me_coaches(user_id uuid primary key references auth.users(id) on delete cascade,active boolean not null default true);
create table public.evolve_me_assignments(coach_id uuid references public.evolve_me_coaches(user_id) on delete cascade,client_id uuid references auth.users(id) on delete cascade,client_label text not null check(length(trim(client_label)) between 1 and 150),active boolean not null default true,primary key(coach_id,client_id),check(coach_id<>client_id));
create function public.evolve_me_is_coach() returns boolean language sql stable security definer set search_path='' as $$ select coalesce(public.evolve_verified(),false) and coalesce(auth.jwt()->>'aal','')='aal2' and exists(select 1 from public.evolve_me_coaches where user_id=auth.uid() and active) $$;
create function public.evolve_me_can_coach(p_coach uuid,p_client uuid) returns boolean language sql stable security definer set search_path='' as $$ select p_coach=auth.uid() and public.evolve_me_is_coach() and exists(select 1 from public.evolve_me_assignments where coach_id=p_coach and client_id=p_client and active) $$;
revoke all on function public.evolve_me_is_coach(),public.evolve_me_can_coach(uuid,uuid) from public,anon,authenticated;
grant execute on function public.evolve_me_is_coach(),public.evolve_me_can_coach(uuid,uuid) to authenticated;
create table public.evolve_me_programmes(id uuid primary key default gen_random_uuid(),coach_id uuid not null,client_id uuid not null,title text not null check(length(trim(title)) between 1 and 150),instructions text not null check(length(trim(instructions)) between 1 and 6000),created_at timestamptz not null default now(),foreign key(coach_id,client_id) references public.evolve_me_assignments(coach_id,client_id) on delete cascade);
create table public.evolve_me_messages(id uuid primary key default gen_random_uuid(),coach_id uuid not null,client_id uuid not null,sender_id uuid not null default auth.uid(),body text not null check(length(trim(body)) between 1 and 4000),created_at timestamptz not null default now(),foreign key(coach_id,client_id) references public.evolve_me_assignments(coach_id,client_id) on delete cascade,check(sender_id in (coach_id,client_id)));
alter table public.evolve_me_coaches enable row level security;
alter table public.evolve_me_assignments enable row level security;
alter table public.evolve_me_programmes enable row level security;
alter table public.evolve_me_messages enable row level security;
revoke all on public.evolve_me_coaches,public.evolve_me_assignments,public.evolve_me_programmes,public.evolve_me_messages from public,anon,authenticated;
grant select on public.evolve_me_assignments,public.evolve_me_programmes,public.evolve_me_messages to authenticated;
grant insert(coach_id,client_id,title,instructions) on public.evolve_me_programmes to authenticated;
grant insert(coach_id,client_id,body) on public.evolve_me_messages to authenticated;
create policy assignment_read on public.evolve_me_assignments for select to authenticated using(public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed()));
create policy programme_read on public.evolve_me_programmes for select to authenticated using(public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed()));
create policy programme_write on public.evolve_me_programmes for insert to authenticated with check(public.evolve_me_can_coach(coach_id,client_id));
create policy message_read on public.evolve_me_messages for select to authenticated using(public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed()));
create policy message_write on public.evolve_me_messages for insert to authenticated with check(sender_id=auth.uid() and (public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_me_assignments a where a.coach_id=evolve_me_messages.coach_id and a.client_id=evolve_me_messages.client_id and a.active))));

-- media

create table public.evolve_me_media(id uuid primary key default gen_random_uuid(),coach_id uuid not null default auth.uid() references public.evolve_me_coaches(user_id),title text not null check(length(trim(title)) between 1 and 150),description text not null default '' check(length(description)<=2000),object_path text not null unique,media_type text not null check(media_type in ('video','audio','image','pdf')),published boolean not null default false,created_at timestamptz not null default now(),check(split_part(object_path,'/',1)=coach_id::text));
alter table public.evolve_me_media enable row level security;
revoke all on public.evolve_me_media from public,anon,authenticated;
grant select on public.evolve_me_media to authenticated;
grant insert(title,description,object_path,media_type),update(title,description,published) on public.evolve_me_media to authenticated;
create policy me_media_read on public.evolve_me_media for select to authenticated using((coach_id=auth.uid() and public.evolve_me_is_coach()) or (published and public.evolve_wellness_allowed()));
create policy me_media_insert on public.evolve_me_media for insert to authenticated with check(coach_id=auth.uid() and public.evolve_me_is_coach() and not published);
create policy me_media_update on public.evolve_me_media for update to authenticated using(coach_id=auth.uid() and public.evolve_me_is_coach()) with check(coach_id=auth.uid() and public.evolve_me_is_coach());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('evolve-me-media','evolve-me-media',false,20971520,array['video/mp4','audio/mpeg','audio/mp4','image/jpeg','image/png','image/webp','application/pdf']);
create policy me_upload on storage.objects for insert to authenticated with check(bucket_id='evolve-me-media' and (storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach());
create policy me_media_object_read on storage.objects for select to authenticated using(bucket_id='evolve-me-media' and ((storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach() or exists(select 1 from public.evolve_me_media m where m.object_path=storage.objects.name and m.published and public.evolve_wellness_allowed())));

-- owner

-- Explicit owner allowlist, provisioned only through trusted SQL.
create table public.evolve_me_owners(user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.evolve_me_owners enable row level security;
revoke all on public.evolve_me_owners from public,anon,authenticated;
create function public.evolve_me_is_owner() returns boolean language sql stable security definer set search_path='' as $$ select coalesce(public.evolve_is_admin(),false) and coalesce(auth.jwt()->>'aal','')='aal2' and exists(select 1 from public.evolve_me_owners where user_id=auth.uid()) $$;
create function public.evolve_me_manage_coach(p_user uuid,p_active boolean) returns void language plpgsql security definer set search_path='' as $$ begin if not public.evolve_me_is_owner() then raise exception 'Owner access required'; end if; if not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'Verified account required'; end if; insert into public.evolve_me_coaches(user_id,active) values(p_user,p_active) on conflict(user_id) do update set active=excluded.active; end $$;
create function public.evolve_me_manage_assignment(p_coach uuid,p_client uuid,p_label text,p_active boolean) returns void language plpgsql security definer set search_path='' as $$ begin if not public.evolve_me_is_owner() then raise exception 'Owner access required'; end if; if not exists(select 1 from auth.users where id=p_client and email_confirmed_at is not null) then raise exception 'Verified client required'; end if; if p_active and not exists(select 1 from public.evolve_me_coaches where user_id=p_coach and active) then raise exception 'Active coach required'; end if; insert into public.evolve_me_assignments(coach_id,client_id,client_label,active) values(p_coach,p_client,trim(p_label),p_active) on conflict(coach_id,client_id) do update set client_label=excluded.client_label,active=excluded.active; end $$;
revoke all on function public.evolve_me_is_owner(),public.evolve_me_manage_coach(uuid,boolean),public.evolve_me_manage_assignment(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.evolve_me_is_owner(),public.evolve_me_manage_coach(uuid,boolean),public.evolve_me_manage_assignment(uuid,uuid,text,boolean) to authenticated;
grant select on public.evolve_me_coaches to authenticated;
create policy me_owner_coach_read on public.evolve_me_coaches for select to authenticated using(public.evolve_me_is_owner());
create policy me_owner_assignment_read on public.evolve_me_assignments for select to authenticated using(public.evolve_me_is_owner());

-- management

create table public.evolve_me_tasks(id uuid primary key default gen_random_uuid(),coach_id uuid not null,client_id uuid not null,title text not null check(length(trim(title)) between 1 and 150),guidance text not null default '' check(length(guidance)<=4000),kind text not null check(kind in ('goal','exercise','reflection')),due_day date,completed boolean not null default false,created_at timestamptz not null default now(),foreign key(coach_id,client_id) references public.evolve_me_assignments(coach_id,client_id));
create table public.evolve_me_appointments(id uuid primary key default gen_random_uuid(),coach_id uuid not null,client_id uuid not null,title text not null check(length(trim(title)) between 1 and 150),starts_at timestamptz not null,duration_minutes integer not null check(duration_minutes between 15 and 120),status text not null default 'proposed' check(status in ('proposed','confirmed','declined','cancelled','completed')),created_at timestamptz not null default now(),foreign key(coach_id,client_id) references public.evolve_me_assignments(coach_id,client_id));
alter table public.evolve_me_tasks enable row level security;
alter table public.evolve_me_appointments enable row level security;
revoke all on public.evolve_me_tasks,public.evolve_me_appointments from public,anon,authenticated;
grant select on public.evolve_me_tasks,public.evolve_me_appointments to authenticated;
grant insert(coach_id,client_id,title,guidance,kind,due_day) on public.evolve_me_tasks to authenticated;
grant insert(coach_id,client_id,title,starts_at,duration_minutes) on public.evolve_me_appointments to authenticated;
create policy me_task_read on public.evolve_me_tasks for select to authenticated using(public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed()));
create policy me_task_insert on public.evolve_me_tasks for insert to authenticated with check(public.evolve_me_can_coach(coach_id,client_id));
create policy me_appointment_read on public.evolve_me_appointments for select to authenticated using(public.evolve_me_can_coach(coach_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed()));
create policy me_appointment_insert on public.evolve_me_appointments for insert to authenticated with check(public.evolve_me_can_coach(coach_id,client_id) and starts_at>now());
create function public.evolve_me_complete_task(p_id uuid,p_completed boolean) returns void language plpgsql security definer set search_path='' as $$ begin update public.evolve_me_tasks t set completed=p_completed where t.id=p_id and t.client_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_me_assignments a join public.evolve_me_coaches c on c.user_id=a.coach_id where a.coach_id=t.coach_id and a.client_id=t.client_id and a.active and c.active); if not found then raise exception 'Task unavailable'; end if; end $$;
create function public.evolve_me_appointment_status(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ begin update public.evolve_me_appointments t set status=p_status where t.id=p_id and ((public.evolve_me_can_coach(t.coach_id,t.client_id) and ((p_status='cancelled' and t.status in ('proposed','confirmed')) or (p_status='completed' and t.status='confirmed' and t.starts_at<=now()))) or (t.client_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_me_assignments a join public.evolve_me_coaches c on c.user_id=a.coach_id where a.coach_id=t.coach_id and a.client_id=t.client_id and a.active and c.active) and ((t.status='proposed' and p_status in ('confirmed','declined') and t.starts_at>now()) or (t.status='confirmed' and p_status='cancelled')))); if not found then raise exception 'Appointment change unavailable'; end if; end $$;
revoke all on function public.evolve_me_complete_task(uuid,boolean),public.evolve_me_appointment_status(uuid,text) from public,anon,authenticated;
grant execute on function public.evolve_me_complete_task(uuid,boolean),public.evolve_me_appointment_status(uuid,text) to authenticated;

-- learning

create table public.evolve_me_learning(id uuid primary key default gen_random_uuid(),coach_id uuid not null default auth.uid() references public.evolve_me_coaches(user_id),kind text not null check(kind in ('lesson','challenge','affirmation','self_love')),title text not null check(length(trim(title)) between 1 and 150),body text not null check(length(trim(body)) between 1 and 12000),published boolean not null default false,created_at timestamptz not null default now());
create table public.evolve_me_learning_progress(user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,learning_id uuid not null references public.evolve_me_learning(id) on delete cascade,completed_at timestamptz not null default now(),primary key(user_id,learning_id));
alter table public.evolve_me_learning enable row level security;
alter table public.evolve_me_learning_progress enable row level security;
revoke all on public.evolve_me_learning,public.evolve_me_learning_progress from public,anon,authenticated;
grant select on public.evolve_me_learning,public.evolve_me_learning_progress to authenticated;
grant insert(kind,title,body),update(title,body,published) on public.evolve_me_learning to authenticated;
grant insert(learning_id),delete on public.evolve_me_learning_progress to authenticated;
create policy me_learning_read on public.evolve_me_learning for select to authenticated using((coach_id=auth.uid() and public.evolve_me_is_coach()) or (published and public.evolve_wellness_allowed()));
create policy me_learning_create on public.evolve_me_learning for insert to authenticated with check(coach_id=auth.uid() and public.evolve_me_is_coach() and not published);
create policy me_learning_edit on public.evolve_me_learning for update to authenticated using(coach_id=auth.uid() and public.evolve_me_is_coach()) with check(coach_id=auth.uid() and public.evolve_me_is_coach());
create policy me_progress_read on public.evolve_me_learning_progress for select to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());
create policy me_progress_add on public.evolve_me_learning_progress for insert to authenticated with check(user_id=auth.uid() and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_me_learning l where l.id=learning_id and l.published));
create policy me_progress_remove on public.evolve_me_learning_progress for delete to authenticated using(user_id=auth.uid() and public.evolve_wellness_allowed());

-- oversight

create policy me_owner_media_read on public.evolve_me_media for select to authenticated using(public.evolve_me_is_owner());
create policy me_owner_learning_read on public.evolve_me_learning for select to authenticated using(public.evolve_me_is_owner());
create function public.evolve_me_moderate(p_kind text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$ begin if not public.evolve_me_is_owner() then raise exception 'Owner required'; end if; if p_kind='media' then update public.evolve_me_media set published=false where id=p_id; elsif p_kind='learning' then update public.evolve_me_learning set published=false where id=p_id; else raise exception 'Invalid resource'; end if; end $$;
create function public.evolve_me_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$ begin if not public.evolve_me_is_owner() then raise exception 'Owner required'; end if; return jsonb_build_object('published_media',(select count(*) from public.evolve_me_media where published),'published_learning',(select count(*) from public.evolve_me_learning where published),'active_assignments',(select count(*) from public.evolve_me_assignments a join public.evolve_me_coaches c on c.user_id=a.coach_id where a.active and c.active),'completed_activities',(select count(*) from public.evolve_me_tasks where completed),'learning_completions',(select count(*) from public.evolve_me_learning_progress)); end $$;
revoke all on function public.evolve_me_moderate(text,uuid),public.evolve_me_summary() from public,anon,authenticated;
grant execute on function public.evolve_me_moderate(text,uuid),public.evolve_me_summary() to authenticated;
create policy me_media_cleanup on storage.objects for delete to authenticated using(bucket_id='evolve-me-media' and (storage.foldername(name))[1]=auth.uid()::text and public.evolve_me_is_coach() and not exists(select 1 from public.evolve_me_media m where m.object_path=storage.objects.name and m.published));
grant delete on public.evolve_me_media to authenticated;
create policy me_media_delete on public.evolve_me_media for delete to authenticated using(coach_id=auth.uid() and public.evolve_me_is_coach() and not published);

-- rewards-notifications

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
create function public.evolve_me_claim_learning_coins() returns integer language plpgsql security definer set search_path='' as $$ declare u uuid:=auth.uid(); balance integer; begin if u is null or not public.evolve_wellness_allowed() then raise exception 'Access required'; end if; perform pg_advisory_xact_lock(hashtextextended(u::text,0)); insert into public.evolve_coin_ledger(user_id,event_key,coins) select u,'me-learning:'||(now() at time zone 'Africa/Johannesburg')::date::text,10 where exists(select 1 from public.evolve_me_learning_progress p join public.evolve_me_learning l on l.id=p.learning_id where p.user_id=u and (p.completed_at at time zone 'Africa/Johannesburg')::date=(now() at time zone 'Africa/Johannesburg')::date and l.published and l.kind in ('lesson','challenge','self_love')) on conflict do nothing; select coalesce(sum(coins),0)::integer into balance from public.evolve_coin_ledger where user_id=u; return balance; end $$;
revoke all on function public.evolve_me_claim_learning_coins() from public,anon,authenticated;
grant execute on function public.evolve_me_claim_learning_coins() to authenticated;

-- Revoked coaches must not receive new client messages.
create function public.evolve_me_active_pair(p_coach uuid,p_client uuid) returns boolean language sql stable security definer set search_path='' as $$ select auth.uid()=p_client and public.evolve_wellness_allowed() and exists(select 1 from public.evolve_me_assignments a join public.evolve_me_coaches c on c.user_id=a.coach_id where a.coach_id=p_coach and a.client_id=p_client and a.active and c.active) $$;
revoke all on function public.evolve_me_active_pair(uuid,uuid) from public,anon,authenticated;
grant execute on function public.evolve_me_active_pair(uuid,uuid) to authenticated;
create policy me_active_recipient_guard on public.evolve_me_messages as restrictive for insert to authenticated with check(public.evolve_me_can_coach(coach_id,client_id) or public.evolve_me_active_pair(coach_id,client_id));
create policy me_active_assignment_client_guard on public.evolve_me_assignments as restrictive for select to authenticated using(public.evolve_me_is_owner() or public.evolve_me_can_coach(coach_id,client_id) or public.evolve_me_active_pair(coach_id,client_id));

do $$ begin if (select count(*) from pg_catalog.pg_tables where schemaname='public' and tablename in ('evolve_me_coaches','evolve_me_assignments','evolve_me_programmes','evolve_me_messages','evolve_me_media','evolve_me_owners','evolve_me_tasks','evolve_me_appointments','evolve_me_learning','evolve_me_learning_progress','evolve_me_read_receipts') and rowsecurity)<>11 then raise exception 'M.E RLS verification failed'; end if; end $$;
-- Prevent overlapping active appointments for the same coach or client.
create function public.evolve_me_check_appointment_overlap() returns trigger language plpgsql security definer set search_path='' as $$ begin
if new.status not in ('proposed','confirmed') then return new; end if;
perform pg_catalog.pg_advisory_xact_lock(least(pg_catalog.hashtextextended(new.coach_id::text,17),pg_catalog.hashtextextended(new.client_id::text,17)));
perform pg_catalog.pg_advisory_xact_lock(greatest(pg_catalog.hashtextextended(new.coach_id::text,17),pg_catalog.hashtextextended(new.client_id::text,17)));
if exists(select 1 from public.evolve_me_appointments a where a.id<>new.id and a.status in ('proposed','confirmed') and (a.coach_id=new.coach_id or a.client_id=new.client_id) and a.starts_at<new.starts_at+new.duration_minutes*interval '1 minute' and new.starts_at<a.starts_at+a.duration_minutes*interval '1 minute') then raise exception 'Appointment overlaps an existing booking'; end if;
return new; end $$;
revoke all on function public.evolve_me_check_appointment_overlap() from public,anon,authenticated;
create trigger me_appointment_overlap before insert or update on public.evolve_me_appointments for each row execute function public.evolve_me_check_appointment_overlap();

-- Revocation also removes public member access to the coach's published resources.
create function public.evolve_me_publisher_active(p_coach uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.evolve_me_coaches where user_id=p_coach and active) $$;
revoke all on function public.evolve_me_publisher_active(uuid) from public,anon,authenticated;
grant execute on function public.evolve_me_publisher_active(uuid) to authenticated;
create policy me_media_active_publisher on public.evolve_me_media as restrictive for select to authenticated using(public.evolve_me_is_owner() or public.evolve_me_publisher_active(coach_id));
create policy me_learning_active_publisher on public.evolve_me_learning as restrictive for select to authenticated using(public.evolve_me_is_owner() or public.evolve_me_publisher_active(coach_id));
create index me_messages_client_date on public.evolve_me_messages(client_id,created_at desc);
create index me_assignments_client on public.evolve_me_assignments(client_id,active);
create index me_progress_learning on public.evolve_me_learning_progress(learning_id);

commit;
select count(*) as installed_tables,count(*) filter(where rowsecurity) as rls_enabled_tables from pg_catalog.pg_tables where schemaname='public' and tablename in ('evolve_me_coaches','evolve_me_assignments','evolve_me_programmes','evolve_me_messages','evolve_me_media','evolve_me_owners','evolve_me_tasks','evolve_me_appointments','evolve_me_learning','evolve_me_learning_progress','evolve_me_read_receipts');
-- Owner allowlist must be provisioned separately using a verified, confirmed owner UUID.
