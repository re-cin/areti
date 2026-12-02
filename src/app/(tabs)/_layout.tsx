import { Tabs } from 'expo-router';
import { Easing } from 'react-native';
import type { IconName } from '@/components/ui/Icon';
import { TabBar } from '@/components/ui/TabBar';
import { colors } from '@/theme';
import { DailyGoalPrompt } from '@/components/pet/DailyGoalPrompt';

/** Switching tabs: a quick, light cross-fade (the moving circle does the rest). */
const TAB_FADE = { animation: 'timing', config: { duration: 140, easing: Easing.out(Easing.quad) } } as const;

const ICONS: Record<string, IconName> = { planner: 'calendar', pomodoro: 'clock', statistics: 'stats', reti: 'ghost' };

export default function TabsLayout() {
  return (
    <>
    <Tabs
      // Our own bar: the orange circle slides (and stretches a little) from tab to tab.
      tabBar={(props) => <TabBar {...props} icons={ICONS} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        transitionSpec: TAB_FADE,
        sceneStyle: { backgroundColor: colors.page },
      }}>
      <Tabs.Screen name="planner" options={{ title: 'Planner' }} />
      <Tabs.Screen name="pomodoro" options={{ title: 'Pomodoro' }} />
      <Tabs.Screen name="statistics" options={{ title: 'Statistics' }} />
      <Tabs.Screen name="reti" options={{ title: 'Reti' }} />
    </Tabs>
    {/* First open of the day: Reti asks for today's study goal. */}
    <DailyGoalPrompt />
    </>
  );
}
