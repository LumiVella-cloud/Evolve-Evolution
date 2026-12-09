begin;
create table public.evolve_member_onboarding_feedback (
 user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
 answer text not null check(length(btrim(answer)) between 1 and 1000),
 submitted_at timestamptz not null default now()
);
alter table public.evolve_member_onboarding_feedback enable row level security;
grant select on public.evolve_member_onboarding_feedback to authenticated;
grant insert(answer) on public.evolve_member_onboarding_feedback to authenticated;
create policy "Members read own onboarding feedback" on public.evolve_member_onboarding_feedback
 for select to authenticated using(user_id=auth.uid() or public.evolve_is_admin());
create function public.evolve_onboarding_feedback_due() returns boolean
language sql stable security definer set search_path='' as $$
 select public.evolve_verified() and exists (
  select 1 from auth.users u where u.id=auth.uid() and u.created_at<=now()-interval '7 days'
 ) and not exists(select 1 from public.evolve_member_onboarding_feedback f where f.user_id=auth.uid())
$$;
revoke execute on function public.evolve_onboarding_feedback_due() from public,anon;
grant execute on function public.evolve_onboarding_feedback_due() to authenticated;
create policy "Members answer once after seven days" on public.evolve_member_onboarding_feedback
 for insert to authenticated with check(user_id=auth.uid() and public.evolve_onboarding_feedback_due());
commit;