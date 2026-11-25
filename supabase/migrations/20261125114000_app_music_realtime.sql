-- Music added on the admin site reaches the app live (Supabase Realtime): uploads, renames,
-- switching a track on/off and deletes show in every sound list within a second or two.
-- Signed-in users may read every row, so a track being switched OFF still reaches them as a change
-- (the app shows only enabled tracks; the audio files are in a public bucket anyway).
drop policy if exists "Users read enabled music" on public.app_music;
create policy "Users read music list" on public.app_music
  for select to authenticated using (true);

alter publication supabase_realtime add table public.app_music;
