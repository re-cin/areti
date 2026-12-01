import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { setPomodoroVisible, showNotice } from '@/stores/notice';
import { Animated, Modal, PanResponder, Pressable, ScrollView, StatusBar, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pill } from '@/components/ui/Pill';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UpcomingSessions } from '@/components/pomodoro/UpcomingSessions';
import { BlockDots } from '@/components/ui/BlockDots';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { formatTimer } from '@/lib/dateHelpers';
import { useDbQuery } from '@/lib/useDbQuery';
import { DEFAULT_GHOST, getGhost } from '@/features/pet/petRepo';
import { RetiTimer, TimerDial } from '@/components/pomodoro/TimerFaces';
import { usePetView } from '@/hooks/usePetView';
import { getNotificationPermission, requestNotificationPermission } from '@/features/timer/notifications';
import { DEFAULT_POMODORO, loadPomodoroSettings } from '@/features/timer/pomodoroSettings';
import { blockMin } from '@/features/timer/session';
import { listUpcomingToday, type UpcomingSession } from '@/features/timer/timerRepo';
import { selectRemainingMs, useTimer, type StartOptions } from '@/features/timer/timerStore';
import { colors, fonts, spacing } from '@/theme';

const PHASE_LABEL = { focus: 'FOCUS', break: 'BREAK', longBreak: 'LONG BREAK' } as const;

/** Height of the compact timer (dots + big time) shown above the expanded sheet. */
const COMPACT_HEIGHT = 150;
const SHEET_RADIUS = 28;

export default function PomodoroScreen() {
  // Lets the "Time to focus" reminder know you're already here (then it shows no popup).
  useFocusEffect(
    useCallback(() => {
      setPomodoroVisible(true);
      return () => setPomodoroVisible(false);
    }, []),
  );
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const [confirmingStop, setConfirmingStop] = useState(false);
  // Upcoming session tapped in the list: its details show on the timer, and play starts it.
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // ---- Bottom sheet: follows the finger, snaps open (compact timer on top) or closed (full timer). ----
  const [screenH, setScreenH] = useState(0);
  const [fullH, setFullH] = useState(0); // height of the full timer area (header .. controls)
  const expandedTop = insets.top + COMPACT_HEIGHT;
  // Closed: the sheet starts right under the controls, but always peeks at least 140px on small phones.
  const collapsedTop = Math.max(expandedTop, screenH > 0 ? Math.min(fullH, screenH - 140) : fullH);
  const measured = screenH > 0 && fullH > 0;

  const [sheetY] = useState(() => new Animated.Value(10_000)); // sheet's top edge, in px from the screen top
  const pos = useRef({ expandedTop, collapsedTop, expanded: false, dragStart: 0 });
  useLayoutEffect(() => {
    pos.current.expandedTop = expandedTop;
    pos.current.collapsedTop = collapsedTop;
    pos.current.expanded = expanded;
  }, [expandedTop, collapsedTop, expanded]);
  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const listY = useRef(0);

  const snap = (open: boolean, velocity = 0) => {
    pos.current.expanded = open;
    setExpanded(open);
    if (!open) listRef.current?.scrollTo({ y: 0, animated: false });
    Animated.spring(sheetY, {
      toValue: open ? pos.current.expandedTop : pos.current.collapsedTop,
      velocity,
      useNativeDriver: true,
      bounciness: 4,
      speed: 14,
    }).start();
  };
  const snapRef = useRef(snap);
  useLayoutEffect(() => { snapRef.current = snap; });

  // Leaving the tab resets the page to its default state (sheet closed, list at the top),
  // so it looks fresh when you come back.
  useFocusEffect(
    useCallback(
      () => () => {
        listRef.current?.scrollTo({ y: 0, animated: false });
        pos.current.expanded = false;
        setExpanded(false);
        setSelectedId(null);
        sheetY.setValue(pos.current.collapsedTop);
      },
      [sheetY],
    ),
  );

  // Keep the sheet in place when sizes change (first layout, timer controls appearing, rotation).
  const dragging = useRef(false);
  useEffect(() => {
    if (measured && !dragging.current) sheetY.setValue(pos.current.expanded ? expandedTop : collapsedTop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, expandedTop, collapsedTop]);

  const drag = useMemo(
    () =>
      // PanResponder registers callbacks for later native gestures; it does not run them during render.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        // Claim vertical drags: any drag while closed; while open, only a downward drag with the list at its top.
        onMoveShouldSetPanResponderCapture: (_e, g) => {
          if (Math.abs(g.dy) < 6 || Math.abs(g.dy) < Math.abs(g.dx)) return false;
          return pos.current.expanded ? g.dy > 0 && listY.current <= 0 : true;
        },
        onPanResponderGrant: () => {
          dragging.current = true;
          sheetY.stopAnimation((v) => {
            pos.current.dragStart = v;
          });
        },
        onPanResponderMove: (_e, g) => {
          const { expandedTop: lo, collapsedTop: hi, dragStart } = pos.current;
          let y = dragStart + g.dy;
          // Soft resistance past the ends
          if (y < lo) y = lo - (lo - y) * 0.2;
          if (y > hi) y = hi + (y - hi) * 0.2;
          sheetY.setValue(y);
        },
        onPanResponderRelease: (_e, g) => {
          const { expandedTop: lo, collapsedTop: hi, dragStart } = pos.current;
          const y = dragStart + g.dy;
          const open = g.vy < -0.4 ? true : g.vy > 0.4 ? false : y < (lo + hi) / 2;
          dragging.current = false;
          snapRef.current(open, g.vy);
        },
        onPanResponderTerminate: () => {
          dragging.current = false;
          snapRef.current(pos.current.expanded);
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [sheetY],
  );

  // 0 = closed, 1 = open. Drives the cross-fade between the full and compact timer.
  // Memoised: the screen re-renders twice a second while the timer runs, and rebuilding these
  // animated nodes on every render re-attaches them natively, which makes the screen flicker.
  const { fullOpacity, compactOpacity } = useMemo(() => {
    const progress = sheetY.interpolate({
      inputRange: [expandedTop, Math.max(expandedTop + 1, collapsedTop)],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    });
    return {
      fullOpacity: progress.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }),
      compactOpacity: progress.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    };
  }, [sheetY, expandedTop, collapsedTop]);
  const sheetTransform = useMemo(() => [{ translateY: sheetY }], [sheetY]);

  // ---- Data ----
  const timer = useTimer();
  const remaining = useTimer(selectRemainingMs);
  const settings = useDbQuery(loadPomodoroSettings, DEFAULT_POMODORO);
  const ghost = useDbQuery(getGhost, DEFAULT_GHOST);
  const upcoming = useDbQuery(listUpcomingToday, [] as UpcomingSession[]);

  const idle = timer.status === 'idle';
  // Only while idle: a tapped session that is still in the list (not removed or finished meanwhile).
  const selected = idle ? upcoming.find((s) => s.id === selectedId) ?? null : null;
  // Idle shows a full focus block (e.g. 25:00) so the countdown starts from there, not from 00:00.
  // With a session picked, it shows that session's own block length and blocks.
  const displayMs = idle ? blockMin(selected?.settings ?? settings, 0) * 60_000 : remaining;
  const run = timer.run;
  const totalDots = run ? run.totalBlocks : selected ? selected.blocks : settings.focusCount;
  // Black = finished blocks only; the block in progress (and every later one) stays white.
  const filledDots = run ? run.completedBlocks : selected ? selected.completedBlocks : 0;

  const start = async (opts?: StartOptions) => {
    if ((await getNotificationPermission()) === 'undetermined') await requestNotificationPermission();
    await timer.start(opts);
  };

  const startSession = (s: UpcomingSession) => {
    if (!idle) {
      if (s.id !== timer.plannedSessionId)
        showNotice({ title: 'A session is running', message: 'Stop the current session before starting another one.' });
      return;
    }
    setSelectedId(null);
    void start({
      subjectId: s.subjectId,
      subjectName: s.subjectName,
      subjectColor: s.subjectColor,
      plannedSessionId: s.id,
      blocks: s.blocks - s.completedBlocks,
      settings: s.settings, // the settings this session was scheduled with
    });
  };

  // Tapping a session no longer starts it: it shows its details on the timer (tap again to clear).
  const selectSession = (s: UpcomingSession) => {
    if (!idle) {
      if (s.id !== timer.plannedSessionId)
        showNotice({ title: 'A session is running', message: 'Stop the current session before starting another one.' });
      return;
    }
    setSelectedId((prev) => (prev === s.id ? null : s.id));
    snap(false);
  };

  // What "End session" will save: the minutes focused in the current block (under 1 min is not saved).
  const focusedMin =
    run?.phase === 'focus' && timer.cfg ? Math.floor((blockMin(timer.cfg, run.completedBlocks) * 60_000 - remaining) / 60_000) : 0;
  const stopHighlight =
    run?.phase !== 'focus'
      ? // On a break: show progress only when there is some (never "0 of 0 blocks done").
        run && run.completedBlocks > 0
        ? `${run.completedBlocks} of ${run.totalBlocks} blocks done`
        : undefined
      : focusedMin >= 1
        ? `${focusedMin} min will be credited to Reti`
        : 'Less than a minute, nothing saved';

  const circle = Math.min(width - 96, 290);

  // Two timer designs: the dial, or Reti holding the time on his body. The arrow switches between them.
  const [retiShown, setRetiShown] = useState(false);
  const [retiAnim] = useState(() => new Animated.Value(0));
  const toggleReti = () => {
    const next = !retiShown;
    if (next) setRetiShown(true);
    Animated.timing(retiAnim, { toValue: next ? 1 : 0, duration: 260, useNativeDriver: true }).start(({ finished }) => {
      if (finished && !next) setRetiShown(false);
    });
  };
  const dialStyle = useMemo(() => ({
    opacity: retiAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [
      { translateX: retiAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 0.3] }) },
      { scale: retiAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) },
    ],
  }), [retiAnim, width]);
  const retiStyle = useMemo(() => ({
    opacity: retiAnim,
    transform: [
      { translateX: retiAnim.interpolate({ inputRange: [0, 1], outputRange: [width * 0.3, 0] }) },
      { scale: retiAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
    ],
  }), [retiAnim, width]);
  const pet = usePetView();
  const retiSize = circle; // the ghost's slot: about the dial's size, so he sits a bit smaller than before
  const timeText = formatTimer(displayMs);
  const timerTag = run ? (timer.status === 'paused' ? 'PAUSED' : PHASE_LABEL[run.phase]) : undefined;

  // Two taps in a row on the timer (dial or Reti) open full screen; two more close it.
  const [fullScreen, setFullScreen] = useState(false);
  const lastTap = useRef(0);
  const onTimerTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 350) { lastTap.current = 0; setFullScreen(open => !open); }
    else lastTap.current = now;
  };
  const fullSize = Math.min(width * 0.86, height * 0.55);

  return (
    <View style={{ flex: 1, backgroundColor: colors.page, overflow: 'hidden' }} onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        setScreenH((prev) => (Math.abs(prev - h) > 1 ? h : prev));
      }}>
      {/* Teal backdrop with a rounded bottom edge */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: -width * 0.25,
          width: width * 1.5,
          height: Math.max(insets.top + 620, collapsedTop + 40),
          backgroundColor: colors.teal,
          borderBottomLeftRadius: width * 0.75,
          borderBottomRightRadius: width * 0.75,
        }}
      />

      {/* Full timer: header, level, dial, controls (fades out as the sheet opens) */}
      <Animated.View
        pointerEvents={expanded ? 'none' : 'auto'}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          setFullH((prev) => (Math.abs(prev - h) > 1 ? h : prev));
        }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, opacity: fullOpacity, paddingTop: insets.top, paddingHorizontal: spacing.lg }}>
        <View style={{ paddingBottom: spacing.xs }}>
          <ScreenHeader title="Pomodoro" gearHref="/settings" />
        </View>

        <View style={{ alignItems: 'center', marginTop: spacing.md, gap: 6 }}>
          <Text style={{ fontFamily: fonts.semiBold, fontSize: 14 }}>{ghost.label}</Text>
          <BlockDots total={totalDots} filled={filledDots} />
          {selected && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4, maxWidth: '100%' }}>
              <Pill label={selected.subjectName} color={selected.subjectColor} />
              <Text style={{ fontFamily: fonts.semiBold, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
                {[
                  selected.taskTitle,
                  `${selected.blocks - selected.completedBlocks} of ${selected.blocks} ${selected.blocks === 1 ? 'block' : 'blocks'} left`,
                  `${selected.settings.focusMin} min focus`,
                ].filter(Boolean).join(' · ')}
              </Text>
              <Pressable onPress={() => setSelectedId(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear selected session">
                <Ionicons name="close-circle" size={18} color={colors.ink} />
              </Pressable>
            </View>
          )}
        </View>

        {/* Timer: the dial, or (arrow) Reti with the time on his body. Double-tap either for full screen. */}
        <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
          <Animated.View pointerEvents={retiShown ? 'none' : 'auto'} style={dialStyle}>
            <TimerDial size={circle} time={timeText} tag={timerTag} onPress={onTimerTap} />
          </Animated.View>
          <Animated.View
            pointerEvents={retiShown ? 'box-none' : 'none'}
            style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: circle + 6, alignItems: 'center', justifyContent: 'center' }, retiStyle]}>
            {retiShown && <RetiTimer size={retiSize} time={timeText} tag={timerTag} expression={pet.expression.id} overlay={pet.overlay}
              customUrl={pet.custom?.url} onPress={onTimerTap} />}
          </Animated.View>
          <Pressable
            onPress={toggleReti}
            hitSlop={16}
            accessibilityRole="button"
            accessibilityLabel={retiShown ? 'Show the timer dial' : 'Show the timer on Reti'}
            style={{ position: 'absolute', right: -spacing.sm, top: (circle + 6) / 2 - 14 }}>
            <Ionicons name={retiShown ? 'chevron-back' : 'chevron-forward'} size={28} color={colors.ink} />
          </Pressable>
        </View>

        {/* Controls */}
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: spacing.md,
            marginTop: spacing.xl,
            marginBottom: spacing.xl,
          }}>
          {idle ? (
            <>
              <IconButton icon="play" size={64} radius={16} backgroundColor={colors.teal} accessibilityLabel={selected ? `Start ${selected.subjectName} session` : 'Start focus'}
                onPress={() => (selected ? startSession(selected) : void start())} />
              <IconButton icon="settings" size={48} accessibilityLabel="Timer settings" onPress={() => router.push('/settings/timer')} />
            </>
          ) : (
            <>
              <IconButton icon="restart" size={52} accessibilityLabel="Restart this phase" onPress={timer.restartPhase} />
              {timer.status === 'running' ? (
                <IconButton icon="pause" size={64} radius={16} backgroundColor={colors.terracotta} accessibilityLabel="Pause" onPress={timer.pause} />
              ) : (
                <IconButton icon="play" size={64} radius={16} backgroundColor={colors.teal} accessibilityLabel="Resume" onPress={timer.resume} />
              )}
              <IconButton icon="settings" size={52} accessibilityLabel="Timer settings" onPress={() => router.push('/settings/timer')} />
              <IconButton icon="close" size={52} accessibilityLabel="End session" onPress={() => setConfirmingStop(true)} />
            </>
          )}
        </View>
      </Animated.View>

      {/* Compact timer shown above the open sheet (fades in) */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: insets.top,
          left: 0,
          right: 0,
          height: COMPACT_HEIGHT,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: compactOpacity,
        }}>
        <BlockDots total={totalDots} filled={filledDots} size={24} />
        <Text style={{ fontFamily: fonts.semiBold, fontSize: 72, lineHeight: 84 }}>{formatTimer(displayMs)}</Text>
      </Animated.View>

      {/* Upcoming sessions sheet: drag it, flick it, or tap its title */}
      <Animated.View
        {...drag.panHandlers}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: Math.max(0, screenH - expandedTop),
          opacity: measured ? 1 : 0,
          transform: sheetTransform,
          backgroundColor: colors.surface,
          borderTopLeftRadius: SHEET_RADIUS,
          borderTopRightRadius: SHEET_RADIUS,
        }}>
        {/* Grab handle */}
        <View style={{ alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.md }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.mutedSoft }} />
        </View>
        <ScrollView
          ref={listRef}
          scrollEnabled={expanded}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => {
            listY.current = e.nativeEvent.contentOffset.y;
          }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
          <UpcomingSessions
            sessions={upcoming}
            focusMin={timer.cfg?.focusMin ?? settings.focusMin}
            activeSessionId={timer.plannedSessionId}
            selectedSessionId={selected?.id ?? null}
            expanded={expanded}
            onToggleExpanded={() => snap(!expanded)}
            // + opens Add Task in Pomodoro mode: only "Schedule Pomodoro" can be used there.
            onAdd={() => router.push({ pathname: '/planner/add-task', params: { from: 'pomodoro' } })}
            onSelect={selectSession}
          />
        </ScrollView>
      </Animated.View>

      {/* Full screen: just the timer, in whichever design is showing. Double-tap (or X / back) closes it. */}
      <Modal visible={fullScreen} animationType="fade" statusBarTranslucent onRequestClose={() => setFullScreen(false)}>
        <StatusBar hidden={fullScreen} />
        <View style={{ flex: 1, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' }}>
          {retiShown
            ? <RetiTimer size={fullSize * 1.1} time={timeText} tag={timerTag} expression={pet.expression.id} overlay={pet.overlay}
                customUrl={pet.custom?.url} onPress={onTimerTap} />
            : <TimerDial size={fullSize} time={timeText} tag={timerTag} onPress={onTimerTap} hint="Double-tap to leave full screen" />}
          <Text variant="caption" color={colors.muted} style={{ position: 'absolute', bottom: insets.bottom + spacing.xl }}>
            Double-tap the timer to exit
          </Text>
          <Pressable onPress={() => setFullScreen(false)} hitSlop={14} accessibilityRole="button" accessibilityLabel="Leave full screen"
            style={{ position: 'absolute', top: insets.top + spacing.md, right: spacing.lg }}>
            <Ionicons name="contract-outline" size={24} color={colors.ink} />
          </Pressable>
        </View>
      </Modal>

      <ConfirmDialog
        visible={confirmingStop && !idle}
        title="End this session?"
        message="Your focus time so far goes to your statistics and gives Reti XP. Only finished blocks count toward your streak."
        highlight={stopHighlight}
        cancelLabel="Keep going"
        confirmLabel="End session"
        confirmColor={colors.terracotta}
        onCancel={() => setConfirmingStop(false)}
        onConfirm={() => {
          setConfirmingStop(false);
          void timer.stop();
        }}
      />
    </View>
  );
}
