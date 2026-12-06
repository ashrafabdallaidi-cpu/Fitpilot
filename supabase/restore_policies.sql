-- Optional. Run once in the Supabase SQL Editor ONLY if, after signing in on a phone with no data, your old runs,
-- workouts, food or water do not come back. It lets each signed-in user read their own rows, and delete their own
-- food entries (so a food you remove in the app is removed here too). Safe to run again.
do $$
declare t text;
begin
  foreach t in array array['nutrition_logs','water_intake','running_sessions','walking_sessions','route_points','exercise_sessions','workout_sets','body_measurements'] loop
    execute format('drop policy if exists "fitpilot read own" on public.%I', t);
    execute format('create policy "fitpilot read own" on public.%I for select to authenticated using (user_id = auth.uid())', t);
  end loop;
  drop policy if exists "fitpilot delete own food" on public.nutrition_logs;
  create policy "fitpilot delete own food" on public.nutrition_logs for delete to authenticated using (user_id = auth.uid());
end $$;
