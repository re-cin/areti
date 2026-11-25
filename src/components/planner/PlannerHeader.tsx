import { View } from 'react-native';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { spacing } from '@/theme';

/**
 * Top of the Planner. The same header and spacing as Pomodoro, Statistics and Reti (avatar opens
 * Account Settings, gear opens Settings), so switching tabs doesn't make the header jump.
 */
export function PlannerHeader() {
  return (
    <View style={{ paddingBottom: spacing.xs }}>
      <ScreenHeader title="Planner" gearHref="/settings" />
    </View>
  );
}
