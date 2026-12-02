import { Stack } from 'expo-router';
import { overlayScreenLayout } from '@/components/ui/OverlayScreen';

export default function PlannerStack() {
  // Screens opened from the planner slide in over it, which stays still; back slides just the top one away.
  return (
    <Stack screenLayout={overlayScreenLayout} screenOptions={{ headerShown: false, presentation: 'transparentModal', animation: 'slide_from_right', contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen
        name="add-task"
        options={{
          presentation: 'transparentModal',
          animation: 'slide_from_right', // how the screen enters
        }}
      />
      {/* Like Add Task: slides in over the screen it was opened from, which stays still underneath. */}
      <Stack.Screen
        name="set-exam"
        options={{
          presentation: 'transparentModal',
          animation: 'slide_from_right',
        }}
      />
      {/* Set Exam's "+ New Sub": a see-through screen over Set Exam with the New Subject sheet */}
      <Stack.Screen name="new-subject" options={{ presentation: 'transparentModal', animation: 'none' }} />
      <Stack.Screen name="exam-study-plan" options={{ presentation: 'transparentModal', animation: 'slide_from_right' }} />
      <Stack.Screen name="index" options={{ presentation: 'card', animation: 'none' }} />
    </Stack>
  );
}
