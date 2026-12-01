import { Text } from '@/components/ui/Text';
import { DAY_NAMES, sameDay } from '@/lib/dates';
import { colors } from '@/theme';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DayColor } from '@/features/planner/dayColors';

/** One week of day cells. The selected day is filled; days with tasks get a dot, and exam days an EXAM label, in the subject's colour. */
export function DayRow({
  days,
  selectedDate,
  dayColors,
  onSelect,
}: {
  days: number[];
  selectedDate: number;
  /** See dayColors: the highest-priority subject per day, or the exam's subject on exam days. */
  dayColors: Map<number, DayColor>;
  onSelect: (day: number) => void;
}) {
  return (
    <View style={styles.dayRow}>
        {days.map((day) => {
          const active = sameDay(day, selectedDate);
          const fg = active ? colors.white : colors.ink;
          const date = new Date(day);
          const mark = dayColors.get(day);
          return (
            <Pressable key={day} onPress={() => onSelect(day)} accessibilityRole="button"
              accessibilityLabel={`${date.toDateString()}${mark?.exam ? ', exam' : ''}`}
              style={[styles.day, active && styles.dayActive]}>
              <Text variant="captionStrong" color={fg}>{DAY_NAMES[date.getDay()]}</Text>
              <Text variant="smallStrong" color={fg}>{date.getDate()}</Text>
              {mark?.exam ? <Text variant="label" color={active ? colors.white : mark.color} style={styles.examLabel}>EXAM</Text>
                : mark ? <View style={[styles.dot, { backgroundColor: mark.color }, active && styles.dotOnActive]} />
                  : active && <View style={[styles.dot, { backgroundColor: colors.white }]} />}
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  // 4px inset on every side, so the selected day (even Mon/Sun at the ends) never touches or gets clipped
  // by the track's rounded edge. Total height stays 60 (52 + 4 + 4) to match STRIP_INNER_H.
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 4 },
  day: { width: 42, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayActive: { backgroundColor: colors.ink },
  dot: { width: 6, height: 6, borderRadius: 3, position: 'absolute', bottom: 4 },
  dotOnActive: { borderWidth: 1, borderColor: colors.white },
  examLabel: { fontSize: 8, lineHeight: 10, letterSpacing: 0 },
});
