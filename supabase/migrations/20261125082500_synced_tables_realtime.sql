-- Every table the app syncs follows Supabase live (Realtime), like subjects: changes from other
-- phones or the table editor reach the phone within a second or two. RLS still applies.
alter publication supabase_realtime add table
  public.study_plans,
  public.planned_sessions,
  public.focus_sessions,
  public.ghost_state,
  public.tasks,
  public.profile,
  public.settings;
