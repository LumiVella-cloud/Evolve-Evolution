-- Members can only see assignments addressed to them. Trainer-side access
-- continues to use the existing active-assignment and MFA checks.
create policy member_reads_active_assignment on public.evolve_trainer_assignments
for select to authenticated using (client_id=auth.uid() and active and public.evolve_wellness_allowed());

create table public.evolve_trainer_messages (
 id uuid primary key default gen_random_uuid(), trainer_id uuid not null, client_id uuid not null,
 sender_id uuid not null default auth.uid(), body text not null check(length(btrim(body)) between 1 and 3000),
 created_at timestamptz not null default now(),
 foreign key(trainer_id,client_id) references public.evolve_trainer_assignments(trainer_id,client_id) on delete cascade
);
create index on public.evolve_trainer_messages(trainer_id,client_id,created_at desc);
alter table public.evolve_trainer_messages enable row level security;
revoke all on public.evolve_trainer_messages from public,anon,authenticated;
grant select on public.evolve_trainer_messages to authenticated;
grant insert(trainer_id,client_id,body) on public.evolve_trainer_messages to authenticated;
create policy conversation_read on public.evolve_trainer_messages for select to authenticated using (
 public.evolve_can_train(trainer_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed() and exists
 (select 1 from public.evolve_trainer_assignments a where a.trainer_id=evolve_trainer_messages.trainer_id and a.client_id=auth.uid() and a.active)));
create policy conversation_send on public.evolve_trainer_messages for insert to authenticated with check (
 sender_id=auth.uid() and (public.evolve_can_train(trainer_id,client_id) or (client_id=auth.uid() and public.evolve_wellness_allowed() and exists
 (select 1 from public.evolve_trainer_assignments a where a.trainer_id=evolve_trainer_messages.trainer_id and a.client_id=auth.uid() and a.active))));

create table public.evolve_trainer_tasks(
 id uuid primary key default gen_random_uuid(), trainer_id uuid not null default auth.uid(), client_id uuid not null,
 day date not null, title text not null check(length(btrim(title)) between 1 and 180), completed boolean not null default false,
 foreign key(trainer_id,client_id) references public.evolve_trainer_assignments(trainer_id,client_id) on delete cascade
);
create index on public.evolve_trainer_tasks(trainer_id, client_id,day);
alter table public.evolve_trainer_tasks enable row level security;
revoke all on public.evolve_trainer_tasks from public,anon,authenticated;
grant select on public.evolve_trainer_tasks to authenticated;
grant insert(client_id,day,title),update(completed) on public.evolve_trainer_tasks to authenticated;
create policy task_assignment on public.evolve_trainer_tasks for all to authenticated using(public.evolve_can_train(trainer_id,client_id)) with check(public.evolve_can_train(trainer_id,client_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('evolve-private-progress','evolve-private-progress',false,8388608,array['image/jpeg','image/png','image/webp']),
 ('evolve-trainer-library','evolve-trainer-library',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
create policy progress_read on storage.objects for select to authenticated using(bucket_id='evolve-private-progress' and (storage.foldername(name))[1]=auth.uid()::text and public.evolve_wellness_allowed());
create policy progress_write on storage.objects for insert to authenticated with check(bucket_id='evolve-private-progress' and (storage.foldername(name))[1]=auth.uid()::text and public.evolve_wellness_allowed());
create policy progress_remove on storage.objects for delete to authenticated using(bucket_id='evolve-private-progress' and (storage.foldername(name))[1]=auth.uid()::text and public.evolve_wellness_allowed());
create policy training_media_read on storage.objects for select to authenticated using(bucket_id='evolve-trainer-library' and exists(
 select 1 from public.evolve_trainer_assignments a where a.active and a.trainer_id::text=(storage.foldername(name))[1] and a.client_id::text=(storage.foldername(name))[2]
 and (public.evolve_can_train(a.trainer_id,a.client_id) or (a.client_id=auth.uid() and public.evolve_wellness_allowed()))));
create policy training_media_write on storage.objects for insert to authenticated with check(bucket_id='evolve-trainer-library' and exists(
 select 1 from public.evolve_trainer_assignments a where a.trainer_id::text=(storage.foldername(name))[1] and a.client_id::text=(storage.foldername(name))[2] and public.evolve_can_train(a.trainer_id,a.client_id)));
create policy training_media_remove on storage.objects for delete to authenticated using(bucket_id='evolve-trainer-library' and exists(
 select 1 from public.evolve_trainer_assignments a where a.trainer_id::text=(storage.foldername(name))[1] and a.client_id::text=(storage.foldername(name))[2] and public.evolve_can_train(a.trainer_id,a.client_id)));
