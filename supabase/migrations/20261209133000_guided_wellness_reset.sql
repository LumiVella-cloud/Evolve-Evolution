begin;
create unique index evolve_guided_reset_once_per_member on public.evolve_challenge_runs(user_id)
where title='7-day wellness reset' and task='Guided reset: movement, one habit and a reflection' and duration_days=7;
commit;