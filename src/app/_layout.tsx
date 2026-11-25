import { SplashOverlay } from '@/components/brand/SplashOverlay';
import { NoticeDialog } from '@/components/ui/NoticeDialog';
import { PremiumEndingReminders } from '@/features/subscription/PremiumEndingReminders';
import { Text } from '@/components/ui/Text';
import { db } from '@/db/client';
import { AudioController } from '@/features/audio/AudioController';
import { useTimerDriver } from '@/features/timer/useTimerDriver';
import { useAutomaticSchedule } from '@/features/planner/useAutomaticSchedule';
import { colors } from '@/theme';
import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold } from '@expo-google-fonts/fredoka';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import migrations from '../../drizzle/migrations';
import { startAutoSync } from '@/sync/sync';
import { loadCachedRemoteSounds, refreshRemoteSounds, startLiveRemoteSounds } from '@/features/audio/remoteSounds';
import { loadCachedPetContent, refreshPetContent } from '@/features/pet/customContent';
import { refreshSessionReminders } from '@/features/timer/reminders';
import { setOnPermissionGranted, setReminderPopup } from '@/features/timer/notifications';
import { isPomodoroVisible, showNotice } from '@/stores/notice';
import { loadNotifications } from '@/lib/notificationPermission';
import { router, usePathname } from 'expo-router';
import { usePreferences } from '@/features/preferences/preferencesStore';


SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Fredoka_400Regular, Fredoka_500Medium, Fredoka_600SemiBold });
  const { success: dbReady, error: dbError } = useMigrations(db, migrations);

// Restores a running Pomodoro and keeps it ticking on every screen.
useTimerDriver(dbReady);

// Load saved Preferences after the database is ready.
const loadPreferences = usePreferences(s => s.loadPreferences);

useEffect(() => {
  if (!dbReady) return;
  void loadPreferences();
}, [dbReady, loadPreferences]);

// Start automatic scheduling after Preferences have been loaded.
useAutomaticSchedule(dbReady);

  const ready = Boolean((fontsLoaded || fontError) && (dbReady || dbError));

  // Sync with Supabase (when signed in) once the local database is ready.
  useEffect(() => {
    if (!dbReady) return;
    return startAutoSync();
  }, [dbReady]);

  // Music added by admins (admin site → Controls → Music): cached list first, then a fresh copy.
  useEffect(() => {
    if (!dbReady) return;
    void loadCachedRemoteSounds().then(() => refreshRemoteSounds()).catch(() => {});
    // Music added on the admin site shows up live everywhere (no reload).
    const stopLiveSounds = startLiveRemoteSounds();
    // Expressions and dialogue added by admins (admin site → Pet).
    void loadCachedPetContent().then(() => refreshPetContent()).catch(() => {});
    return stopLiveSounds;
  }, [dbReady]);

  // Which page is showing, read by the reminder popup below.
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => { pathRef.current = pathname; }, [pathname]);

  // "Pomodoro in 5 minutes" reminders: schedule them, show areti's popup when one fires while the
  // app is open, and open the Pomodoro tab when one is tapped from the phone's notifications.
  useEffect(() => {
    if (!dbReady) return;
    setReminderPopup((title, message, openPomodoro) => {
      if (!openPomodoro) {
        showNotice({ title, message });
        return;
      }
      // Start time. Already on the Pomodoro page: no popup (the chime still plays).
      if (isPomodoroVisible() || pathRef.current.startsWith('/pomodoro')) return;
      // Elsewhere: show "Time to focus" first; Okay then fades over to the Pomodoro page
      // (closing any screen on top, e.g. Settings or Add Task).
      showNotice({
        title,
        message,
        onPress: () => {
          if (router.canDismiss()) router.dismissAll();
          router.navigate('/pomodoro');
        },
      });
    });
    setOnPermissionGranted(() => void refreshSessionReminders());
    void refreshSessionReminders();
    // Back in the app: set the reminders up again (the in-app popup timers pause in the background).
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshSessionReminders();
    });
    // Not available in Expo Go on Android (loadNotifications returns null there).
    const tap = loadNotifications()?.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as { kind?: string } | undefined;
      if (data?.kind === 'reminder') router.navigate('/pomodoro');
    });
    return () => {
      tap?.remove();
      appState.remove();
    };
  }, [dbReady]);
  // The splash overlay stays on top (and hides the native splash) until it has faded out.
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  const splash = splashDone ? null : (
    <SplashOverlay ready={ready} fontsLoaded={Boolean(fontsLoaded)} onFinish={finishSplash} />
  );

  let content = null;
  if (ready && dbError) {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.page }}>
        <Text variant="heading">Database failed to start</Text>
        <Text>{dbError.message}</Text>
      </View>
    );
  } else if (ready) {
    content = (
      <>
        <StatusBar style="dark" />
        {/* Background sound during focus + chime when a phase ends */}
        <AudioController enabled={dbReady} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.page } }}>
          {/* Sign in fades its own content in (see auth.tsx), so no slide here. */}
          <Stack.Screen name="auth" options={{ animation: 'none' }} />
          <Stack.Screen name="forgot-password" />
          <Stack.Screen name="verify-email" />
          <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: 'fade' }} />
        </Stack>
        <NoticeDialog />
        {/* "24 hours / 1 hour of Premium left" pop-ups */}
        <PremiumEndingReminders />
      </>
    );
  }

  // The splash is always the last child, so it stays mounted (and on top) while
  // the app appears underneath it, then removes itself after fading out.
  return (
    <>
      {content}
      {splash}
    </>
  );
}
