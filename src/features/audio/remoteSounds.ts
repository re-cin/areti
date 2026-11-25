import { AppState } from 'react-native';
import { create } from 'zustand';
import { deviceStorage } from '@/lib/storage';
import { supabase, supabaseConfigured } from '@/lib/supabase';

// Music added by admins on the admin website (Controls → Music). Rows live in
// public.app_music, files in the public "music" Storage bucket. The app lists only enabled ones. The list is cached on the phone, so the
// names still show offline; playing a sound streams it, so that part needs internet.

export type RemoteSound = { title: string; url: string };
type Lists = { background: RemoteSound[]; notification: RemoteSound[] };

const CACHE_KEY = 'remoteSounds.v1';

export const useRemoteSounds = create<Lists>(() => ({ background: [], notification: [] }));

/** Loads the cached list right away (no network). */
export async function loadCachedRemoteSounds() {
  try {
    const raw = await deviceStorage.getItem(CACHE_KEY);
    if (raw) useRemoteSounds.setState(JSON.parse(raw) as Lists);
  } catch {
    // A bad cache just means no extra sounds until the next refresh.
  }
}

/** Fetches the enabled sounds from Supabase. Needs a signed-in user; silently keeps the old list otherwise. */
export async function refreshRemoteSounds() {
  if (!supabaseConfigured) return;
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return;
  const { data, error } = await supabase
    .from('app_music')
    .select('title, kind, file_path')
    .eq('enabled', true)
    .order('created_at', { ascending: true });
  if (error || !data) return;
  const url = (path: string) => supabase.storage.from('music').getPublicUrl(path).data.publicUrl;
  const lists: Lists = {
    background: data.filter((r) => r.kind === 'background').map((r) => ({ title: r.title, url: url(r.file_path) })),
    notification: data.filter((r) => r.kind === 'notification').map((r) => ({ title: r.title, url: url(r.file_path) })),
  };
  useRemoteSounds.setState(lists);
  await deviceStorage.setItem(CACHE_KEY, JSON.stringify(lists)).catch(() => {});
}

export const remoteBackgroundUrl = (name: string) =>
  useRemoteSounds.getState().background.find((s) => s.title === name)?.url ?? null;
export const remoteNotificationUrl = (name: string) =>
  useRemoteSounds.getState().notification.find((s) => s.title === name)?.url ?? null;

/**
 * Keeps the admin's music live in every sound list (Pomodoro settings, Add Task, exam study plan):
 * an upload, rename, switch on/off or delete on the admin site arrives within a second or two
 * through Supabase Realtime, no reload needed. Also re-checks when the app comes back to the
 * foreground. Call once at start-up; returns a stop function.
 */
export function startLiveRemoteSounds(): () => void {
  if (!supabaseConfigured) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const refreshSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void refreshRemoteSounds().catch(() => {}), 300); // an upload changes a few things at once
  };
  const channel = supabase
    .channel('app-music')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_music' }, refreshSoon)
    .subscribe();
  // Signing in (or out) changes what can be read: fetch again.
  const auth = supabase.auth.onAuthStateChange(() => refreshSoon());
  const app = AppState.addEventListener('change', (state) => state === 'active' && refreshSoon());
  return () => {
    clearTimeout(timer);
    auth.data.subscription.unsubscribe();
    app.remove();
    void supabase.removeChannel(channel);
  };
}
