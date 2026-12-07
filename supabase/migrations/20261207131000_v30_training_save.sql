begin;
create function public.evolve_save_training_session(p_day date,p_title text,p_duration integer,p_sets jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; item jsonb; n integer:=0;
begin
 if auth.uid() is null or not public.evolve_wellness_allowed() then raise exception 'Wellness access required'; end if;
 if p_sets is null or jsonb_typeof(p_sets)<>'array' then raise exception 'Invalid sets'; end if;
 if jsonb_array_length(p_sets) not between 1 and 200 then raise exception 'Invalid set count'; end if;
 insert into public.evolve_training_sessions(day,title,duration_minutes) values(p_day,p_title,p_duration) returning id into sid;
 for item in select value from jsonb_array_elements(p_sets) loop
 n:=n+1;
 insert into public.evolve_training_sets(session_id,exercise,set_number,reps,weight_kg,rpe,rir,set_type,group_label)
 values(sid,item->>'exercise',n,(item->>'reps')::integer,(item->>'weight_kg')::numeric,(item->>'rpe')::numeric,(item->>'rir')::integer,item->>'set_type',item->>'group_label');
 end loop;
 return sid;
end $$;
revoke all on function public.evolve_save_training_session(date,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.evolve_save_training_session(date,text,integer,jsonb) to authenticated;
commit;
