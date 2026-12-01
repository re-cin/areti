
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MONTHS } from '@/lib/dateHelpers';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/Icon';
import { NeoButton } from '@/components/ui/NeoButton';
import { Text } from '@/components/ui/Text';
import { borders, colors, radii, spacing } from '@/theme';
import { usePreferences } from '@/features/preferences/preferencesStore';
import { Segmented, type SegmentOption } from '@/components/ui/Segmented';
import { useState } from 'react';

export type StudyPlanListItem = {
  id: string;
  title: string;
  subject: string;
  color: string;
  examDate: number;
  /** When the exam was set (epoch ms). */
  createdAt: number;
};

type Order = 'upcoming' | 'created';
const ORDER_OPTIONS: SegmentOption<Order>[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'created', label: 'Date created' },
];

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

export function StudyPlansSheet({
  visible,
  plans,
  onClose,
  onDismiss,
  onView,
  onDelete,
  onCreate,
}: {
  visible: boolean;
  plans: StudyPlanListItem[];
  onClose: () => void;
  onView: (id: string) => void;
  onDismiss?: () => void;
  onDelete: (plan: StudyPlanListItem) => void;
  onCreate: () => void;
}) {
  const dateFormat = usePreferences(s => s.preferences.dateFormat);
  // Upcoming: nearest exam on top. Date created: newest first.
  const [order, setOrder] = useState<Order>('upcoming');
  const sorted = [...plans].sort((a, b) =>
    order === 'upcoming' ? a.examDate - b.examDate || a.createdAt - b.createdAt : b.createdAt - a.createdAt || a.examDate - b.examDate);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Back to planner"
            style={styles.row}
          >
            <Icon name="chevronLeft" size={20} />
            <Text variant="heading">Study plans</Text>
          </Pressable>
          <Text variant="caption" color={colors.muted}>
            {plans.length} {plans.length === 1 ? 'plan' : 'plans'}
          </Text>
        </View>

        {plans.length > 1 && (
          <View style={styles.order}>
            <Text variant="caption" color={colors.muted}>Sort by</Text>
            <Segmented options={ORDER_OPTIONS} value={order} onChange={setOrder} />
          </View>
        )}

        <ScrollView contentContainerStyle={styles.list}>
          {!plans.length && (
            <Text color={colors.muted}>
              No upcoming exams. Set an exam to create a study plan.
            </Text>
          )}

          {sorted.map(plan => (
            <View key={plan.id} style={styles.plan}>
              <Pressable
                onPress={() => onView(plan.id)}
                style={styles.details}
                accessibilityRole="button"
                accessibilityLabel={`Open ${plan.title} study plan`}
              >
                <Text variant="smallStrong">{plan.title}</Text>

                <View
                  style={[styles.subject, { backgroundColor: plan.color }]}
                >
                  <Text variant="label" color={colors.white}>
                    {plan.subject}
                  </Text>
                </View>

                <Text variant="caption" color={colors.muted}>
                  {formatDate(plan.examDate, dateFormat)}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => onDelete(plan)}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${plan.title} study plan`}
                hitSlop={8}
                style={styles.delete}
              >
                <Icon name="trash" size={20} color={colors.dangerDark} />
              </Pressable>

              <Pressable
                onPress={() => onView(plan.id)}
                accessibilityLabel={`View ${plan.title}`}
                hitSlop={8}
              >
                <Icon name="chevronRight" size={20} />
              </Pressable>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <NeoButton label="Set exam" icon="calendar" onPress={onCreate} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.splash,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: borders.thin,
    borderColor: colors.studyPlan.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  order: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  list: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.divider,
    paddingVertical: spacing.lg,
  },
  details: {
    flex: 1,
    gap: spacing.sm,
  },
  subject: {
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.studyPlan.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  delete: {
    padding: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.tile,
  },
  footer: {
    padding: spacing.xl,
  },
});
