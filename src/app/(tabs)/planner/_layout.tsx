import { Stack } from 'expo-router';

export default function PlannerStack() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="add-task"
        options={{
          presentation: 'transparentModal',
          animation: 'slide_from_right', // how the screen enters
        }}
      />
      <Stack.Screen name="set-exam" options={{ animation: 'slide_from_right' }} />
      {/* Set Exam's "+ New Sub": a see-through screen over Set Exam with the New Subject sheet */}
      <Stack.Screen name="new-subject" options={{ presentation: 'transparentModal', animation: 'none' }} />
      <Stack.Screen name="exam-study-plan" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
