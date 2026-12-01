import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { showNotice } from '@/stores/notice';
import { useTimer } from '@/features/timer/timerStore';
import { SettingsScaffold } from '@/components/settings/SettingsScaffold';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { NeoBox } from '@/components/ui/NeoBox';
import { Text } from '@/components/ui/Text';
import { useDbQuery } from '@/lib/useDbQuery';
import { shareTextFile } from '@/lib/exportFile';
import { syncNow, type SyncResult } from '@/sync/sync';
import { clearAllData, clearStudyHistory, clearSubjects, exportAllData } from '@/features/account/accountRepo';
import { DeleteAccountModal } from '@/components/settings/DeleteAccountModal';
import {
  getNotificationPermission,
  requestNotificationPermission,
  type PermissionState,
} from '@/features/timer/notifications';
import { borders, colors, fonts, radii, spacing } from '@/theme';

const PERMISSION_LABEL: Record<PermissionState, string> = {
  granted: 'Granted',
  denied: 'Denied',
  undetermined: 'Not asked',
  unsupported: 'Unavailable',
};

/** What to tell the user after tapping Cloud Sync, for each way a sync can end. */
const SYNC_NOTICE: Record<SyncResult, { title: string; message: string }> = {
  ok: { title: 'Synced', message: 'Your progress is saved to your account. It also syncs automatically while the app is open.' },
  offline: {
    title: "Couldn't sync",
    message: "Check your internet connection and try again. Your changes are safe on this phone and will sync once you're back online.",
  },
  error: {
    title: "Couldn't sync",
    message: 'Something went wrong on the server. Your changes are safe on this phone; areti will try again automatically.',
  },
  'signed-out': { title: 'Not signed in', message: 'Sign in to save your progress to your account.' },
  'not-configured': { title: 'Sync is off', message: 'This copy of areti is not connected to a server (missing Supabase settings).' },
};

export default function PrivacyScreen() {
  const [refresh, setRefresh] = useState(0);
  const permission = useDbQuery(getNotificationPermission, 'undetermined' as PermissionState, refresh);

  const onPermission = async () => {
    if (permission === 'granted' || permission === 'unsupported') return;
    if (permission === 'denied') {
      showNotice({
        title: 'Notifications are off',
        message: 'Turn them on in your phone settings so the timer can tell you when a block ends.',
        cancelLabel: 'Not now',
        buttonLabel: 'Open settings',
        onPress: () => void Linking.openSettings(),
      });
      return;
    }
    await requestNotificationPermission();
    setRefresh((r) => r + 1);
  };

  const [syncing, setSyncing] = useState(false);
  const onSync = async () => {
    if (syncing) return;
    setSyncing(true);
    const result = await syncNow(); // never throws; failed syncs also retry automatically
    setSyncing(false);
    showNotice(SYNC_NOTICE[result]);
  };

  const onExport = async () => {
    try {
      const json = await exportAllData();
      const day = new Date().toISOString().slice(0, 10); // e.g. 2026-11-23
      await shareTextFile(`areti-export-${day}.json`, json);
    } catch (e) {
      showNotice({ title: 'Export failed', message: e instanceof Error ? e.message : String(e) });
    }
  };

  // Wait for the confirm popup to finish closing before opening the next one (iOS).
  const later = (title: string, message: string) => setTimeout(() => showNotice({ title, message }), 400);
  const failed = (title: string) => (e: unknown) => later(title, e instanceof Error ? e.message : String(e));

  const onClearHistory = () =>
    showNotice({
      title: 'Clear study history?',
      message:
        'This clears your past study sessions only: the focus time you logged, and finished or past tasks. Your statistics, streak and Reti’s level start again. Your subjects, exams and today’s and upcoming tasks stay.',
      cancelLabel: 'Cancel',
      buttonLabel: 'Clear history',
      onPress: () => {
        useTimer.getState().reset(); // a running session would belong to the cleared history
        clearStudyHistory()
          .then(({ tasks, focus }) => {
            void syncNow(); // erase it on the account (and other phones) now, not in a minute
            later('Study history cleared', tasks + focus === 0
              ? 'There were no past sessions to clear.'
              : `${focus} logged focus ${focus === 1 ? 'session' : 'sessions'} and ${tasks} past ${tasks === 1 ? 'task' : 'tasks'} cleared.`);
          })
          .catch(failed("Couldn't clear history"));
      },
    });

  // The last two need two confirmations: a popup, then typing DELETE.
  const [typed, setTyped] = useState<null | 'subjects' | 'all'>(null);
  const [clearing, setClearing] = useState(false);
  const TEXT = {
    subjects: {
      title: 'Clear subjects & study data?',
      message: 'This deletes all your subjects, exams, tasks and study sessions, past and upcoming, on every phone. Your statistics and Reti’s level start again. Reti’s name and look and your settings stay.',
      button: 'Continue',
    },
    all: {
      title: 'Clear all app data?',
      message: 'This deletes everything: your subjects, exams, tasks and study sessions, Reti (his name, level and expressions) and every custom setting, which go back to their defaults, on every phone. Your account and Premium stay.',
      button: 'Continue',
    },
  } as const;
  const askFirst = (what: 'subjects' | 'all') =>
    showNotice({
      title: TEXT[what].title,
      message: TEXT[what].message,
      cancelLabel: 'Cancel',
      buttonLabel: TEXT[what].button,
      onPress: () => setTimeout(() => setTyped(what), 400), // after the popup has closed
    });
  const onConfirmTyped = async () => {
    if (!typed || clearing) return;
    setClearing(true);
    const what = typed;
    try {
      useTimer.getState().reset();
      if (what === 'subjects') {
        const count = await clearSubjects();
        void syncNow();
        setTyped(null);
        later('Subjects & study data cleared', count === 0 ? 'There was nothing to clear.'
          : `${count} ${count === 1 ? 'subject' : 'subjects'} and all exams, tasks and study sessions were deleted.`);
      } else {
        await clearAllData();
        void syncNow();
        setTyped(null);
        later('App data cleared', 'Everything was erased and your settings are back to their defaults. Your account and Premium stay.');
      }
    } catch (e) {
      setTyped(null);
      failed(what === 'subjects' ? "Couldn't clear subjects" : "Couldn't clear app data")(e);
    } finally {
      setClearing(false);
    }
  };

  const granted = permission === 'granted';

  return (
    <SettingsScaffold title="Privacy & Data">
      <NeoBox style={{ padding: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View>
            <Text style={{ fontFamily: fonts.semiBold }}>Permissions</Text>
            <Text variant="caption" color={colors.muted}>
              Notifications
            </Text>
          </View>
          <Pressable onPress={onPermission} accessibilityRole="button" accessibilityLabel={`Notifications ${PERMISSION_LABEL[permission]}`}>
            <View
              style={{
                backgroundColor: granted ? colors.ink : colors.surface,
                borderRadius: radii.pill,
                borderWidth: borders.thin,
                borderColor: colors.ink,
                paddingHorizontal: 12,
                paddingVertical: 3,
              }}>
              <Text variant="caption" color={granted ? colors.white : colors.ink} style={{ fontFamily: fonts.semiBold }}>
                {PERMISSION_LABEL[permission]}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontFamily: fonts.semiBold, fontSize: 17 }}>Cloud Sync</Text>
              <Text variant="caption" color={colors.muted}>
                • {syncing ? 'Syncing…' : 'On'}
              </Text>
            </View>
            <Text variant="caption" color={colors.muted}>
              Auto-sync progress to cloud servers
            </Text>
          </View>
          <IconButton icon="sync" backgroundColor={colors.terracotta} accessibilityLabel="Cloud sync" onPress={onSync} />
        </View>
      </NeoBox>

      <Text style={{ fontFamily: fonts.semiBold }} color={colors.muted}>
        Account Management
      </Text>

      <NeoBox style={{ padding: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.semiBold, fontSize: 17 }}>Export Data</Text>
            <Text variant="caption" color={colors.muted}>
              Download study schedules, timer history & pet logs
            </Text>
          </View>
          <IconButton icon="download" backgroundColor={colors.teal} accessibilityLabel="Export data" onPress={onExport} />
        </View>

        <ClearRow title="Clear study history" caption="Past study sessions only. Subjects, exams and upcoming tasks stay." button="Clear" onPress={onClearHistory} divider />
        <ClearRow title="Clear subjects & study data" caption="All subjects, exams, tasks and sessions, past and upcoming" button="Clear" onPress={() => askFirst('subjects')} divider />
        <ClearRow title="Clear all app data" caption="Everything, including Reti and your custom settings" button="Clear All" onPress={() => askFirst('all')} />
      </NeoBox>
      <DeleteAccountModal
        visible={typed !== null}
        deleting={clearing}
        title="Are you sure?"
        message={typed === 'all'
          ? 'All your app data, Reti and your settings will be erased. This cannot be undone.'
          : 'All your subjects, exams, tasks and study sessions will be erased. This cannot be undone.'}
        onCancel={() => setTyped(null)}
        onConfirm={() => void onConfirmTyped()}
      />
    </SettingsScaffold>
  );
}

/** One "clear" action: title and caption on the left, a red button on the right. */
function ClearRow({ title, caption, button, onPress, divider }: { title: string; caption: string; button: string; onPress: () => void; divider?: boolean }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.md },
      divider && { paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.semiBold, fontSize: 17 }}>{title}</Text>
        <Text variant="caption" color={colors.muted}>{caption}</Text>
      </View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}>
        {({ pressed }) => (
          <View style={{ transform: pressed ? [{ translateX: 3 }, { translateY: 3 }] : [] }}>
            <NeoBox shadow={!pressed} offset={3} radius={12} backgroundColor={colors.dangerSoft} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Icon name="trash" size={16} />
              <Text variant="caption" style={{ fontFamily: fonts.medium, fontSize: 14 }}>{button}</Text>
            </NeoBox>
          </View>
        )}
      </Pressable>
    </View>
  );
}
