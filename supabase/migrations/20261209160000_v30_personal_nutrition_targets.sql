alter table public.evolve_food_goals
  add column if not exists age_years integer
    check (age_years between 19 and 78),
  add column if not exists weight_kg numeric
    check (weight_kg between 25 and 300),
  add column if not exists height_cm numeric
    check (height_cm between 100 and 250),
  add column if not exists sex_equation text
    check (sex_equation in ('female', 'male')),
  add column if not exists ree_kcal numeric
    check (ree_kcal between 500 and 8000),
  add column if not exists ree_source text
    check (ree_source in ('measured', 'mifflin_st_jeor')),
  add column if not exists activity_level text
    check (activity_level in ('sedentary', 'light', 'moderate', 'high')),
  add column if not exists goal_type text
    check (goal_type in ('maintain', 'fat_loss', 'muscle_gain'));
