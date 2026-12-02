import { useBack } from '@/components/ui/OverlayScreen';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioFocus } from '@/stores/audioFocus';
import { showNotice } from '@/stores/notice';
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Dropdown } from '@/components/ui/Dropdown';
import { NeoBox } from '@/components/ui/NeoBox';
import { NeoButton } from '@/components/ui/NeoButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Slider } from '@/components/ui/Slider';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import {
  DEFAULT_POMODORO,
  DEFAULT_TIMING,
  loadPomodoroSettings,
  POMODORO_LIMITS,
  savePomodoroSettings,
  type PomodoroSettings,
} from '@/features/timer/pomodoroSettings';
import { useTimer } from '@/features/timer/timerStore';
import { getDraftSummary, getTaskSummary, scheduleTaskPomodoro, type TaskSummary } from '@/features/timer/timerRepo';
import { clearTaskDraft, getTaskDraft, type TaskDraft } from '@/features/planner/pendingTask';
import { addTask, updateTask } from '@/db/queries/tasks';
import { formatClock, startOfDay, MONTHS } from '@/lib/dateHelpers';
import { Pill } from '@/components/ui/Pill';
import { backgroundSource, notificationSource, useBackgroundSoundNames, useNotificationSoundNames } from '@/features/audio/sounds';
import { refreshRemoteSounds } from '@/features/audio/remoteSounds';
import { useSoundPreview } from '@/features/audio/useSoundPreview';
import { colors, fonts, spacing } from '@/theme';
import { usePreferences } from '@/features/preferences/preferencesStore';

const minutes = (v: number) => `${v} min`;
const formatDate = (ts: number, format: string) => {
  const date = new Date(ts);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();

  switch (format) {
    case 'Month d': // November 29
      return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
    case 'mm/dd/yy':
      return `${month}/${day}/${String(year).slice(-2)}`;
    case 'yyyy-mm-dd':
      return `${year}-${month}-${day}`;
    case 'dd/mm/yy':
    default:
      return `${day}/${month}/${String(year).slice(-2)}`;
  }
};

export default function TimerSettingsScreen() {
  const goBack = useBack();
  const { width } = useWindowDimensions();
  const [form, setForm] = useState<PomodoroSettings>(DEFAULT_POMODORO);
  const [loaded, setLoaded] = useState(false);
  const running = useTimer((s) => s.status !== 'idle');

  const timeFormat = usePreferences(s => s.preferences.timeFormat);
  const dateFormat = usePreferences(s => s.preferences.dateFormat);

  const preview = useSoundPreview();
  const backgroundNames = useBackgroundSoundNames();
  const notificationNames = useNotificationSoundNames();
  // Pick up music an admin added since the app opened.
  useEffect(() => {
    void refreshRemoteSounds().catch(() => {});
  }, []);
  // Opened from Planner > Add Task > Schedule Pomodoro: saving also schedules that task.
  // Only a task passed in by Add Task counts; a plain visit (gear button) never shows the scheduling card.
  const params = useLocalSearchParams<{ taskId?: string; sound?: string; draft?: string }>();
  const taskId = typeof params.taskId === 'string' && params.taskId.length > 0 ? params.taskId : undefined;
  // Add Task > Schedule Pomodoro hands over the task it filled in, NOT saved yet: only Save & Schedule
  // saves it. Going back drops it (the Add Task form is still there, filled in).
  const [draft] = useState<TaskDraft | null>(() => (params.draft === '1' ? getTaskDraft() : null));
  const forTask = Boolean(taskId || draft);
  // Notification sound picked on Add Task (same list as here), used as the starting value.
  const taskSound = forTask && typeof params.sound === 'string' && params.sound ? params.sound : undefined;

  // Pause the running session's background sound while this screen is open, so previews don't overlap it.
  const setSettingsOpen = useAudioFocus((st) => st.setSettingsOpen);
  useFocusEffect(
    useCallback(() => {
      setSettingsOpen(true);
      return () => setSettingsOpen(false);
    }, [setSettingsOpen]),
  );
  const [taskResult, setTaskResult] = useState<{ id: string; row: TaskSummary | null } | null>(null);
  const summaryKey = taskId ?? (draft ? 'draft' : undefined);
  const task = taskResult && taskResult.id === summaryKey ? taskResult.row : null;
  useEffect(() => {
    if (!summaryKey) return;
    let live = true;
    const load = draft ? getDraftSummary(draft) : getTaskSummary(taskId!);
    load.then(row => { if (live) setTaskResult({ id: summaryKey, row }); })
      .catch(() => { if (live) setTaskResult({ id: summaryKey, row: null }); });
    return () => { live = false; };
  }, [summaryKey, draft, taskId]);
  // Leaving without Save & Schedule: forget the unsaved task.
  useEffect(() => () => { if (draft) clearTaskDraft(); }, [draft]);
  const insets = useSafeAreaInsets();
  // Locked while a volume slider is being dragged, so the page does not scroll with your finger.
  const [scrollLocked, setScrollLocked] = useState(false);
  const sliderLock = { onDragStart: () => setScrollLocked(true), onDragEnd: () => setScrollLocked(false) };

  useEffect(() => {
    loadPomodoroSettings().then((s) => {
      setForm(taskSound ? { ...s, notificationSound: taskSound } : s);
      setLoaded(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof PomodoroSettings>(key: K, value: PomodoroSettings[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const savingRef = useRef(false); // a double tap must not add the task twice
  const savedDraftId = useRef<string | null>(null);
  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      await saveOnce();
    } finally {
      savingRef.current = false;
    }
  };
  const saveOnce = async () => {
    preview.stop();
    await savePomodoroSettings(form);
    if (taskId || draft) {
      let scheduled: { date: number } | null = null;
      try {
        // The task from Add Task is saved only now (new, or the edited one).
        // (A retry after a failed schedule reuses the task saved the first time.)
        let id = taskId;
        if (draft) {
          if (!savedDraftId.current) {
            const { editId, ...input } = draft;
            savedDraftId.current = editId ? await updateTask(editId, input) : await addTask(input);
            clearTaskDraft();
          }
          id = savedDraftId.current;
        }
        scheduled = await scheduleTaskPomodoro(id!, form);
      } catch (e) {
        Alert.alert('Could not schedule the Pomodoro', e instanceof Error ? e.message : String(e));
        return;
      }
      if (!scheduled) {
        Alert.alert('Task not found', 'This task was deleted, so there is nothing to schedule.');
        return;
      }
      router.setParams({ taskId: '' });
      if (scheduled.date !== startOfDay(new Date()).getTime()) {
        const message = `It will show in Upcoming Sessions on ${formatDate(scheduled.date, dateFormat)}.`;
        // Shown once this screen has closed and the Pomodoro tab is up: iOS can't open a popup
        // while a screen is still being dismissed, so showing it right away made it vanish.
        setTimeout(() => showNotice({ title: 'Pomodoro scheduled', message, icon: 'clock' }), 600);
      }
      // Show it in Upcoming Sessions
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/pomodoro');
      return;
    }
    goBack();
  };

  const interval = (key: keyof typeof POMODORO_LIMITS, label: string, format?: (v: number) => string) => {
    const [min, max, step] = POMODORO_LIMITS[key];
    return (
      <Row label={label}>
        <Stepper
          value={form[key]}
          onChange={(v) => {
            preview.stop(); // touching the timer settings ends the sound preview
            set(key, v);
          }}
          min={min} max={max} step={step} format={format} accessibilityLabel={label} />
      </Row>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: -width * 0.25,
          width: width * 1.5,
          height: 460,
          backgroundColor: colors.teal,
          borderBottomLeftRadius: width * 0.75,
          borderBottomRightRadius: width * 0.75,
        }}
      />
      {/* No swipe-to-go-back here: leave only with the < button (or Save Settings). */}
      <Stack.Screen options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />
      {/* Sticky header: stays at the top while the settings scroll */}
      <View style={{ backgroundColor: colors.teal, paddingTop: insets.top, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, zIndex: 2 }}>
        <ScreenHeader title="Settings" back />
      </View>
      <ScrollView
        scrollEnabled={!scrollLocked}
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.xl }}
        keyboardShouldPersistTaps="handled">

        {task && (
          <NeoBox style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Text variant="caption" color={colors.muted} style={{ fontFamily: fonts.semiBold }}>
              SCHEDULING A POMODORO FOR
            </Text>
            <Text style={{ fontFamily: fonts.semiBold, fontSize: 17 }}>{task.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Pill label={task.subjectName} color={task.subjectColor} />
              <Text variant="caption" color={colors.muted}>
                {formatDate(task.date, dateFormat)} ·{' '}
                {formatClock(task.startMinute, timeFormat)} – {formatClock(task.endMinute, timeFormat)}
              </Text>
            </View>
          </NeoBox>
        )}

        <NeoBox style={{ padding: spacing.lg, gap: spacing.xs }}>
          <SectionTitle>Time Interval</SectionTitle>
          {interval('focusCount', 'Focus count')}
          {interval('focusMin', 'Focus time', minutes)}

          {/* Short breaks come between blocks, so with 1 block there are none (setting disabled).
              The long break always comes once, at the end. */}
          <View pointerEvents={form.focusCount >= 2 ? 'auto' : 'none'} style={{ opacity: form.focusCount >= 2 ? 1 : 0.4 }}>
            {interval('breakMin', 'Break time', minutes)}
          </View>
          {interval('longBreakMin', 'Long break time', minutes)}
          {/* Back to 4 × 25 min, 5 min breaks, 15 min long break (saved with Save Settings). */}
          <Pressable
            onPress={() => {
              preview.stop();
              setForm((f) => ({ ...f, ...DEFAULT_TIMING }));
            }}
            hitSlop={8}
            style={{ alignSelf: 'flex-end', marginTop: spacing.sm }}
            accessibilityRole="button"
            accessibilityLabel="Reset timing to defaults">
            <Text variant="caption" color={colors.tealText} style={{ fontFamily: fonts.semiBold }}>
              Reset to defaults (4 × 25 min, 5 / 15 min breaks)
            </Text>
          </Pressable>
          {running && (
            <Text variant="caption" color={colors.muted} style={{ marginTop: spacing.xs }}>
              A session is running. Your changes (times and sounds) apply from the next session.
            </Text>
          )}

          <SectionTitle style={{ marginTop: spacing.lg }}>Audio & Ambience</SectionTitle>
          <Label>Background Sound</Label>
          <Dropdown
            value={form.backgroundSound}
            options={backgroundNames}
            onChange={(v) => {
              set('backgroundSound', v);
              preview.play(backgroundSource(v), form.backgroundVolume, { background: v });
            }}
            accessibilityLabel="Background sound"
          />
          <VolumeLabel label="Background Volume" value={form.backgroundVolume} />
          <Slider
            value={form.backgroundVolume}
            onChange={(v) => {
              set('backgroundVolume', v);
              preview.setVolume(v);
            }}
            accessibilityLabel="Background volume"
            onDragStart={() => {
              sliderLock.onDragStart();
              // Keep (or start) the background preview so you hear the volume while dragging
              if (!preview.isPlayingBackground(form.backgroundSound))
                preview.play(backgroundSource(form.backgroundSound), form.backgroundVolume, { background: form.backgroundSound });
            }}
            onDragEnd={sliderLock.onDragEnd}
          />

          <Label>Notification Sound</Label>
          <Dropdown
            value={form.notificationSound}
            options={notificationNames}
            onChange={(v) => {
              set('notificationSound', v);
              preview.play(notificationSource(v), form.notificationVolume);
            }}
            accessibilityLabel="Notification sound"
          />
          <VolumeLabel label="Notification Volume" value={form.notificationVolume} />
          <Slider
            value={form.notificationVolume}
            onChange={(v) => {
              set('notificationVolume', v);
              preview.setVolume(v);
            }}
            accessibilityLabel="Notification volume"
            onDragStart={sliderLock.onDragStart}
            onDragEnd={() => {
              sliderLock.onDragEnd();
              // Let you hear the new level
              preview.play(notificationSource(form.notificationSound), form.notificationVolume);
            }}
          />
        </NeoBox>

        <NeoButton label={forTask && task ? 'Save & Schedule' : 'Save Settings'} backgroundColor={colors.terracotta} onPress={save} disabled={!loaded} />
      </ScrollView>
    </View>
  );
}

function SectionTitle({ children, style }: { children: string; style?: object }) {
  return (
    <View style={[{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: spacing.sm, marginBottom: spacing.xs }, style]}>
      <Text variant="bodyStrong" style={{ fontFamily: fonts.semiBold, fontSize: 17 }}>
        {children}
      </Text>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}>
      <Text color={colors.muted}>{label}</Text>
      {children}
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Text color={colors.muted} style={{ marginTop: spacing.sm, marginBottom: spacing.xs }}>
      {children}
    </Text>
  );
}

function VolumeLabel({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.md }}>
      <Text color={colors.muted}>{label}</Text>
      <Text variant="caption" style={{ fontFamily: fonts.semiBold }}>
        {value}%
      </Text>
    </View>
  );
}
