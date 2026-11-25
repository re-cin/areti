-- The app's Subjects page follows this table live (Supabase Realtime): changes and deletes,
-- including rows removed in the table editor, reach the phone within a second or two.
-- RLS still applies: each phone only receives its own subjects (deletes carry only the id).
alter publication supabase_realtime add table public.subjects;
