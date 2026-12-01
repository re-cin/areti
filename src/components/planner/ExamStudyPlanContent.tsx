import { Icon } from '@/components/ui/Icon';
import { MONTHS } from '@/lib/dateHelpers';
import { studyGoalHours } from '@/features/planner/rules';
import { NeoBox } from '@/components/ui/NeoBox';
import { NeoButton } from '@/components/ui/NeoButton';
import { PlanAccessCard, type StudyPlanAccess } from '@/components/planner/PlanAccessCard';
import { Segmented } from '@/components/ui/Segmented';
import { AudioAmbienceSettings } from '@/components/planner/AudioAmbienceSettings';
import { Text } from '@/components/ui/Text';
import type { ExamPreferences } from '@/features/planner/examsRepo';
import { studyWindows } from '@/features/planner/engine';
import { textOn, type DayColor } from '@/features/planner/dayColors';
import { addDays, monthLabel, startOfDay, startOfWeek } from '@/lib/dates';
import { formatDuration, formatTime } from '@/lib/format';
import { borders, colors, fonts, radii, spacing } from '@/theme';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { usePreferences, use24Hour } from '@/features/preferences/preferencesStore';

const palette = colors.studyPlan;
const difficultyOptions = [{ key: '1', label: 'Low' }, { key: '3', label: 'Medium' }, { key: '5', label: 'High' }];
export type StudyPlanCard = {
  key: string; title: string; subject: string; color: string;
  startMinute: number; endMinute: number; blocks?: number; locked?: boolean;
  /** Set on the This Exam list (all days): the session's day, shown on the card. */
  date?: number;
};
type SettingKey = 'focusCount' | 'focusMin' | 'breakMin' | 'longBreakMin' | 'dailyGoalMin';
export type ExamStudyPlanContentProps = {
  title: string; subjectName: string; subjectColor: string; difficulty: number;
  examDate: number; today: number; selectedDate: number;
  /** Any day in the month the calendar shows. Moving months changes only this, not the selected day. */
  calendarMonth: number;
  /** Subject colour per day: study sessions and exam days (see dayColors). */
  dayColors: Map<number, DayColor>;
  prefs: ExamPreferences; excluded: number[]; editingDates: boolean; extraOpen: boolean;
  sessions: StudyPlanCard[]; shortfall: number; error: string; status: string;
  saving: boolean; loadingPreview: boolean; protectedCount: number;
  deleting?: boolean;
  access: StudyPlanAccess;
  actions: {
    back: () => void; settings: () => void; subject: () => void;
    difficulty: (value: number) => void; examDate: () => void; preferences: () => void;
    scope: (scope: 'this' | 'all') => void; changeCalendar: (direction: number) => void;
    selectDate: (date: number) => void; editDates: () => void; cancelDates: () => void; saveDates: () => void;
    pickStart: () => void; pickEnd: () => void; adjust: (key: SettingKey, direction: number) => void;
    toggleExtra: () => void; toggleWeekday: (day: number) => void;
    protectSubjects: () => void; regenerate: () => void; save: () => void;
    deletePlan: () => void;
    upgrade: () => void; rescheduleMissed: () => void;
  };
};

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
      return `${year}-${month}-${String(day).padStart(2, '0')}`;
    default:
      return `${day}/${month}/${String(year).slice(-2)}`;
  }
};

/** Shared, controlled view: real data in the app and the same layout for visual verification. */
export function ExamStudyPlanContent(p: ExamStudyPlanContentProps) {
  const use24h = use24Hour();
  const { prefs, actions } = p;
  const dateFormat = usePreferences(s => s.preferences.dateFormat);
  // The whole month of the selected date: every week that has one of its days (5 or 6 rows).
  // Days of the neighbouring months that fill the first and last rows are shown faded.
  const shown = new Date(p.calendarMonth);
  const monthStart = new Date(shown.getFullYear(), shown.getMonth(), 1).getTime();
  const monthEnd = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getTime();
  const first = startOfWeek(monthStart);
  const weekCount = Math.ceil((Math.round((monthEnd - first) / 86400000) + 1) / 7);
  const weeks = Array.from({ length: weekCount }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
  const daysLeft = Math.max(0, Math.round((p.examDate - p.today) / 86400000));
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View pointerEvents="none" style={styles.hero} />
      <View style={styles.header}>
        <Pressable onPress={actions.back} accessibilityLabel="Back to planner" style={styles.headerLink}>
          <Icon name="chevronLeft" size={20} color={palette.text} />
          <Text variant="subheading" style={styles.heading}>Exam Study Plan</Text>
        </Pressable>
        <Pressable onPress={actions.settings} hitSlop={12} accessibilityLabel="Settings"><Icon name="settings" size={19} color={palette.text} /></Pressable>
      </View>

      <View style={styles.examRow}>
        <Text variant="smallStrong" numberOfLines={2} style={styles.examTitle}>{p.title}</Text>
        <Pressable onPress={actions.subject} accessibilityLabel="Edit exam subject" style={[styles.subject, { backgroundColor: p.subjectColor }]}>
          <Text variant="label" color={colors.white} numberOfLines={1} style={styles.subjectText}>{p.subjectName}</Text>
          <Icon name="chevronDown" size={13} color={colors.white} />
        </Pressable>
      </View>
      <View style={styles.configuration}>
        <Text variant="small" style={styles.label}>Difficulty</Text>
        <Segmented options={difficultyOptions} value={String(p.difficulty <= 2 ? 1 : p.difficulty >= 4 ? 5 : 3)} onChange={value => actions.difficulty(Number(value))} />
        <Text variant="caption" style={styles.empty}>
          Study goal: {studyGoalHours(p.difficulty).join('–')} hours before the exam
        </Text>
        <Text variant="small" style={styles.label}>Exam date</Text>
        <View style={styles.examDateRow}>
          <Pressable style={styles.examDateControl} onPress={actions.examDate} accessibilityRole="button" accessibilityLabel="Change exam date">
            <NeoBox radius={radii.pill} offset={2} backgroundColor={palette.text} style={styles.examDatePill}>
              <Icon name="calendar" size={14} color={palette.surface} />
              <Text variant="smallStrong" color={palette.surface}>{formatDate(p.examDate, dateFormat)}</Text>
            </NeoBox>
          </Pressable>
        </View>
        {!!p.status && <Text accessibilityLiveRegion="polite" variant="caption" style={styles.status}>{p.status}</Text>}
      </View>

      <PlanAccessCard access={p.access} busy={p.saving} onUpgrade={actions.upgrade} onReschedule={actions.rescheduleMissed} />

      <NeoBox radius={18} offset={1} shadowColor={colors.divider} backgroundColor={palette.surface} style={styles.card}>
        <View style={styles.between}>
          <View style={styles.row}><Text variant="smallStrong">Study schedule</Text><Icon name="sync" size={13} color={palette.text} /></View>
          <Pressable onPress={p.editingDates ? actions.cancelDates : actions.editDates} style={styles.row} hitSlop={8} accessibilityLabel={p.editingDates ? 'Cancel date changes' : 'Edit study dates'}>
            <Icon name={p.editingDates ? 'close' : 'pencil'} size={12} color={palette.muted} />
            <Text variant="caption" style={styles.quiet}>{p.editingDates ? 'Cancel Changes' : 'Edit'}</Text>
          </Pressable>
        </View>

        <View style={styles.toggle}>
          {(['this', 'all'] as const).map(scope => <Pressable key={scope} onPress={() => actions.scope(scope)} accessibilityRole="button" accessibilityState={{ selected: prefs.scope === scope }} style={styles.toggleSlot}>
            <View style={[styles.togglePill, prefs.scope === scope && styles.toggleSelected]}><Text variant="smallStrong" color={prefs.scope === scope ? palette.text : palette.muted}>{scope === 'this' ? 'This Exam' : 'All Exams'}</Text></View>
          </Pressable>)}
        </View>
        {prefs.scope === 'this' && <Text variant="caption" style={styles.scopeHint}>Preferences apply to this exam. Choose All Exams to apply them to your other upcoming exams.</Text>}
        <View style={styles.divider} />

        <View style={styles.monthHeader}>
          <Pressable onPress={() => actions.changeCalendar(-1)} hitSlop={12} accessibilityLabel="Previous study dates"><Icon name="chevronLeft" size={17} color={palette.text} /></Pressable>
          <Text variant="smallStrong">{monthLabel(p.calendarMonth)}</Text>
          <Pressable onPress={() => actions.changeCalendar(1)} hitSlop={12} accessibilityLabel="Next study dates"><Icon name="chevronRight" size={17} color={palette.text} /></Pressable>
        </View>
        <View style={styles.weekRow}>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(label => <Text key={label} variant="caption" style={styles.weekday}>{label}</Text>)}</View>
        {weeks.map((week, i) => <View key={i} style={styles.weekRow}>
          {week.map(date => {
              const included = date >= p.today && studyWindows({ ...prefs, excluded: p.excluded, examDate: p.examDate }, date).length > 0;
            const selected = date === startOfDay(p.selectedDate);
            const mark = p.dayColors.get(date);
            const isExam = !!mark?.exam;
            // Editing dates: every included day shows this exam's colour. Otherwise days with sessions or exams show their subject.
            const fill = p.editingDates ? (included || date === p.examDate ? p.subjectColor : undefined) : mark?.color;
            const fg = selected ? palette.surface : fill ? textOn(fill) : colors.placeholder;
            return <Pressable key={date} onPress={() => actions.selectDate(date)} accessibilityRole="button" accessibilityLabel={`${new Date(date).toDateString()}${isExam ? ', exam' : mark ? ', study day' : ', no study scheduled'}`} accessibilityState={{ selected }}
              style={[styles.day, !!fill && { backgroundColor: fill }, selected && styles.selectedDay, selected && !!fill && { borderColor: fill },
                p.editingDates && !included && date >= p.today && date < p.examDate && styles.excludedDay,
                (date < monthStart || date > monthEnd) && !selected && styles.otherMonthDay]}>
              <Text variant="captionStrong" color={fg}>{new Date(date).getDate()}</Text>
              {(isExam || (p.editingDates && date === p.examDate)) && <Text variant="label" color={fg} style={styles.examLabel}>EXAM</Text>}
              {selected && !isExam && <View style={styles.selectedDot} />}
            </Pressable>;
          })}
        </View>)}
        {p.editingDates && <View style={styles.editFooter}>
          <Text variant="caption" style={[styles.scopeHint, styles.grow]}>Tap dates to include or exclude them from the study plan.</Text>
          <Pressable onPress={actions.saveDates} disabled={p.saving} accessibilityRole="button" style={styles.smallButton}><Text variant="captionStrong">Save Changes</Text></Pressable>
        </View>}

        <View style={styles.divider} />
        <View style={styles.summary}>
          <Text variant="captionStrong" style={styles.summaryDate}>{formatDate(p.selectedDate, dateFormat)}</Text>
          <Text variant="caption" color={colors.terracottaDark} style={styles.countdown}>{daysLeft === 0 ? 'Exam today' : `Exam in\n${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}</Text>
        </View>

        {/* This Exam: all of this exam's sessions (every day). All Exams: the selected day's sessions. */}
        {!p.editingDates && <View style={styles.sessionList}>
          {p.loadingPreview ? <Text variant="caption" style={styles.empty}>Updating schedule…</Text> : p.sessions.length ? p.sessions.map(session => <NeoBox key={session.key} shadow={false} offset={0} radius={12} backgroundColor={palette.surface} style={styles.session}>
            <View style={styles.sessionTime}><Text variant="captionStrong" style={styles.timeText}>{formatTime(session.startMinute, use24h)}</Text><Text variant="caption" style={styles.durationText}>{formatDuration(session.endMinute - session.startMinute)}</Text></View>
            <View style={[styles.sessionDetails, { borderLeftColor: session.color }]}>
              {session.date !== undefined && <Text variant="captionStrong" style={styles.sessionDate}>{formatDate(session.date, dateFormat)}</Text>}
              <Text variant="smallStrong" numberOfLines={2} style={styles.sessionTitle}>{session.title}</Text>
              <View style={styles.row}><View style={[styles.sessionSubject, { backgroundColor: session.color }]}><Text variant="label" color={colors.white} style={styles.sessionSubjectText}>{session.subject}</Text></View>
                {session.locked && <Text variant="caption" style={styles.durationText}>Fixed</Text>}
              </View>
            </View>
          </NeoBox>) : <Text variant="caption" style={styles.empty}>{prefs.scope === 'this'
            ? 'No study sessions for this exam yet. Tap Regenerate Schedule to plan them.'
            : p.selectedDate === p.examDate ? 'Exam day. Your study sessions are scheduled before this date.' : 'No study sessions on this day. Select a coloured date to view your plan.'}</Text>}
          {prefs.scope === 'all' && <Pressable onPress={actions.protectSubjects} style={styles.protectedRow} accessibilityRole="button">
            <Text variant="caption" style={[styles.quiet, styles.grow]}>Keep existing sessions in place{p.protectedCount ? ` (${p.protectedCount} subjects)` : ''}</Text><Icon name="chevronRight" size={15} color={palette.muted} />
          </Pressable>}
        </View>}

        <Pressable onPress={actions.preferences} style={styles.protectedRow} accessibilityRole="button" accessibilityLabel="Change planner study slots in Preferences">
          <Text variant="caption" style={[styles.quiet, styles.grow]}>Change your study times in Preferences</Text><Icon name="chevronRight" size={15} color={palette.muted} />
        </Pressable>
        {/* No "focus blocks won't fit" warning: a day stops at a standard Pomodoro set (the daily
            limit, shared by all exams), and that is expected, not a problem to warn about. */}
        {!!p.error && <Text variant="caption" accessibilityLiveRegion="polite" style={styles.warning}>{p.error}</Text>}
        <View style={styles.divider} />
        {!p.editingDates && <><NeoButton label={p.saving ? 'Updating schedule…' : 'Regenerate Schedule'} backgroundColor={colors.inkSoft} textColor={palette.surface} style={styles.regenerate} contentStyle={styles.buttonFace} icon={<Icon name="sync" size={18} color={palette.surface} />} disabled={p.saving || p.loadingPreview || !!p.error} onPress={actions.regenerate} /><View style={styles.divider} /></>}

        <View style={styles.between}><Text variant="smallStrong">Pomodoro</Text><Text variant="caption" color={colors.terracottaDark}>Target: {prefs.focusCount} blocks</Text></View>
        <SettingRow label="Focus count" value={String(prefs.focusCount)} onMinus={() => actions.adjust('focusCount', -1)} onPlus={() => actions.adjust('focusCount', 1)} />
        <SettingRow label="Focus time" value={`${prefs.focusMin} min`} onMinus={() => actions.adjust('focusMin', -1)} onPlus={() => actions.adjust('focusMin', 1)} />
        <SettingRow label="Break time" value={`${prefs.breakMin} min`} onMinus={() => actions.adjust('breakMin', -1)} onPlus={() => actions.adjust('breakMin', 1)} />
        <SettingRow label="Long break time" value={`${prefs.longBreakMin} min`} onMinus={() => actions.adjust('longBreakMin', -1)} onPlus={() => actions.adjust('longBreakMin', 1)} />
        <Pressable onPress={actions.toggleExtra} style={styles.additional} accessibilityRole="button" accessibilityState={{ expanded: p.extraOpen }}><Text variant="caption" style={styles.quiet}>Additional settings</Text><Icon name={p.extraOpen ? 'chevronUp' : 'chevronDown'} size={15} color={palette.muted} /></Pressable>
        {p.extraOpen && <AudioAmbienceSettings />}
      </NeoBox>
      <View style={styles.save}><NeoButton label={p.saving ? 'Saving…' : 'Save study plan'} backgroundColor={palette.button} textColor={palette.surface} icon={<Icon name="download" size={19} color={palette.surface} />} contentStyle={styles.saveButtonFace} disabled={p.saving || p.loadingPreview || p.editingDates || !!p.error} onPress={actions.save} /></View>
      <Pressable onPress={actions.deletePlan} disabled={p.saving || p.deleting} accessibilityRole="button" accessibilityLabel="Delete this study plan" style={styles.deletePlan}>
        <Icon name="trash" size={16} color={colors.dangerDark} /><Text variant="smallStrong" color={colors.dangerDark}>{p.deleting ? 'Deleting study plan…' : 'Delete study plan'}</Text>
      </Pressable>
    </ScrollView>
  );
}

function SettingRow({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return <View style={styles.settingRow}><Text variant="small" style={[styles.quiet, styles.grow]}>{label}</Text>
    <Pressable onPress={onMinus} hitSlop={10} accessibilityLabel={`Decrease ${label}`}><Icon name="chevronLeft" size={16} color={palette.text} /></Pressable>
    <Text variant="smallStrong" style={styles.settingValue}>{value}</Text>
    <Pressable onPress={onPlus} hitSlop={10} accessibilityLabel={`Increase ${label}`}><Icon name="chevronRight" size={16} color={palette.text} /></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  deletePlan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  root: { flex: 1, backgroundColor: colors.splash }, content: { paddingHorizontal: spacing.xl - spacing.xs, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.sm },
  hero: { position: 'absolute', backgroundColor: colors.welcomeTeal, top: -150, height: 660, left: -48, right: -48, borderBottomLeftRadius: 200, borderBottomRightRadius: 200 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: borders.thin, borderColor: palette.text, paddingTop: spacing.sm, paddingBottom: spacing.lg, paddingHorizontal: spacing.xs, marginBottom: spacing.xs },
  headerLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 }, heading: { fontSize: 21, lineHeight: 28, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }, grow: { flex: 1 },
  examRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingTop: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: borders.thin, borderColor: palette.border }, examTitle: { flex: 1, fontSize: 17, lineHeight: 24 },
  subject: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '44%', borderWidth: borders.thin, borderColor: palette.border, borderRadius: radii.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs }, subjectText: { flexShrink: 1, fontSize: 10, letterSpacing: 0.3 },
  configuration: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingBottom: spacing.md }, label: { fontSize: 13, lineHeight: 17 }, examDateRow: { flexDirection: 'row', gap: spacing.sm }, examDateControl: { flex: 1 }, examDatePill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.sm }, status: { fontFamily: fonts.medium, textAlign: 'center', color: palette.muted, marginTop: spacing.xs },
  card: { padding: spacing.lg, gap: spacing.sm, borderColor: palette.border },
  toggle: { flexDirection: 'row', borderWidth: borders.thin, borderColor: palette.border, borderRadius: radii.pill, backgroundColor: palette.toggle, padding: 3 }, toggleSlot: { flex: 1 }, togglePill: { borderWidth: borders.thin, borderColor: 'transparent', borderRadius: radii.pill, alignItems: 'center', paddingVertical: spacing.xs }, toggleSelected: { borderColor: palette.border, backgroundColor: colors.welcomeTeal },
  scopeHint: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 15, textAlign: 'center', color: palette.muted, paddingHorizontal: spacing.xs }, quiet: { color: palette.muted, fontFamily: fonts.medium }, divider: { backgroundColor: palette.divider, height: 1, marginVertical: spacing.xs },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl, paddingVertical: spacing.sm }, weekRow: { flexDirection: 'row', gap: spacing.xs + 1 }, weekday: { flex: 1, fontSize: 10, fontFamily: fonts.medium, textAlign: 'center', color: palette.quiet },
  day: { flex: 1, minWidth: 0, height: 40, borderWidth: 1, borderColor: palette.border, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surface }, selectedDay: { backgroundColor: palette.text, borderColor: palette.calendar, borderWidth: borders.thick }, excludedDay: { opacity: 0.55 }, otherMonthDay: { opacity: 0.35 }, examLabel: { fontSize: 7, lineHeight: 9, letterSpacing: 0 }, selectedDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: palette.surface, position: 'absolute', bottom: 5 },
  editFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs }, smallButton: { backgroundColor: colors.welcomeTeal, borderWidth: borders.thin, borderColor: palette.border, borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, backgroundColor: colors.splash, borderRadius: spacing.xs, padding: spacing.md, marginBottom: spacing.xs }, summaryDate: { flex: 1, color: palette.muted, fontSize: 12 }, countdown: { fontSize: 11, lineHeight: 14, textAlign: 'right' },
  sessionList: { gap: spacing.sm }, session: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, borderWidth: 1, borderColor: palette.border }, sessionTime: { width: 46, alignItems: 'center', paddingRight: spacing.sm }, timeText: { fontSize: 11 }, durationText: { fontFamily: fonts.medium, fontSize: 10, lineHeight: 14, color: palette.muted }, sessionDetails: { flex: 1, borderLeftWidth: 3, paddingLeft: spacing.md, gap: spacing.xs }, sessionTitle: { fontSize: 12, lineHeight: 16 }, sessionDate: { fontSize: 10, lineHeight: 13, color: palette.muted }, sessionSubject: { alignSelf: 'flex-start', borderRadius: radii.pill, borderWidth: 0.5, borderColor: palette.border, paddingHorizontal: spacing.xs + 2, paddingVertical: 1 }, sessionSubjectText: { fontSize: 8, lineHeight: 11, letterSpacing: 0.2 }, protectedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderColor: palette.divider, gap: spacing.sm }, empty: { color: palette.muted, fontFamily: fonts.medium, fontSize: 12, paddingVertical: spacing.sm },
  range: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingTop: spacing.sm }, timePill: { paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.sm }, warning: { color: colors.dangerDark, fontFamily: fonts.medium, fontSize: 11, lineHeight: 15 }, regenerate: { marginVertical: spacing.xs }, buttonFace: { paddingVertical: spacing.sm + 2, borderRadius: 14 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: 1, borderColor: palette.divider, paddingVertical: spacing.md }, settingValue: { width: 66, textAlign: 'center' }, additional: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm }, studyDay: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.border, borderRadius: radii.pill, height: 32 }, save: { marginTop: spacing.md, marginBottom: spacing.sm }, saveButtonFace: { paddingVertical: spacing.md, borderRadius: 15 },
});
