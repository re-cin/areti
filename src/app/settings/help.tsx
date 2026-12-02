
import Constants from 'expo-constants';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { emailSupport, SUPPORT_EMAIL } from '@/lib/support';

import { SettingsScaffold } from '@/components/settings/SettingsScaffold';
import { NeoBox } from '@/components/ui/NeoBox';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, fonts, spacing } from '@/theme';

const faqSections = [
  {
    title: 'Getting Started',
    questions: [
      {
        question: 'What is areti?',
        answer:
          'areti is a study companion. You add your subjects and exam dates, and it plans Pomodoro study sessions before each exam, times your focus, tracks your progress, and grows your ghost, Reti, as you study.',
      },
      {
        question: 'How do I get started?',
        answer:
          'Sign in, add your subjects, then add an exam with Set Exam on the Planner. Generate a schedule to have your study sessions planned for you, or add your own tasks with Add Task. Start a session from the Pomodoro tab.',
      },
    ],
  },
  {
    title: 'Focus Timer',
    questions: [
      {
        question: 'How do I start a focus session?',
        answer:
          'Open the Pomodoro tab and press play, or pick one of today\'s scheduled sessions from the list first. Focus time, break time, long break and the number of focus blocks are set in Settings › Timer (25 / 5 / 15 minutes and 4 blocks by default).',
      },
      {
        question: 'What happens if I end a session early?',
        answer:
          'Every whole minute you focused still counts toward your statistics and Reti. Under one minute, nothing is saved. Only finished focus blocks count toward your streak.',
      },
      {
        question: 'How are focus minutes credited?',
        answer:
          'Each focus block is credited with the whole minutes you actually focused, rounded down. At most 10 hours are credited per day.',
      },
    ],
  },
  {
    title: 'Subjects',
    questions: [
      {
        question: 'How do I add a subject?',
        answer:
          'Go to User Settings › Manage Subjects and tap Add Subject, or tap "+ New Sub" while adding a task or exam. Give it a name and pick a color. Two subjects can\'t have the same name.',
      },
      {
        question: 'Can I edit or delete a subject?',
        answer:
          'Yes. In Manage Subjects you can rename a subject, change its color, or delete it. Deleting a subject also removes its tasks, scheduled sessions and exam dates; past focus time stays in your statistics. You can search your subjects by name.',
      },
    ],
  },
  {
    title: 'Planner and Exams',
    questions: [
      {
        question: 'What is the Planner for?',
        answer:
          'The Planner shows your tasks, study sessions and exams by day, in a week or month view. Each day is marked in the color of its subject, and exam days are marked EXAM.',
      },
      {
        question: 'How does the study plan work?',
        answer:
          'Add an exam with its date and difficulty, then generate a schedule. areti plans about one Pomodoro session a day before the exam, aiming for a total study time by difficulty: Low 3–6 hours, Medium 8–12 hours, High 15–20 hours. With more days available it plans more, up to the top of the range; with fewer days it makes sure you reach the minimum. Harder exams get study time first when exams compete.',
      },
      {
        question: 'Can I choose when I study?',
        answer:
          'Yes. In an exam\'s study plan you can choose which days to study, exclude dates, set the session length and keep some subjects\' sessions in place. Your usual study times are set in Settings › Preferences › Planner Study Slots.',
      },
      {
        question: 'What is the daily study goal?',
        answer:
          'It is how much focus time you aim for each day, from 1 to 7 hours. Reti asks for it the first time you open the app each day. You can change it in Settings › Preferences until you start studying that day, at most twice a day.',
      },
    ],
  },
  {
    title: 'Reti, your ghost',
    questions: [
      {
        question: 'How does Reti gain experience?',
        answer:
          'Reti earns 1 EXP for each credited focus minute. A study streak adds a bonus: ×1.1 from 3 days in a row and ×1.2 from 7. Leveling up unlocks new expressions, which you can preview by tapping them on the Reti tab.',
      },
      {
        question: 'Why does Reti change moods?',
        answer:
          'Reti\'s mood follows your study momentum and your progress toward today\'s goal. Reti also looks focused while you study, gets nervous the day before an exam, gets tired after about 7 hours of study in a day, and sleeps during your sleep hours.',
      },
    ],
  },
  {
    title: 'Premium',
    questions: [
      {
        question: 'What is the difference between Free and Premium?',
        answer:
          'Both plans use the same study planner and include cloud sync. Free gives you 3 schedule generations a month; a generated schedule stays as it is until you generate again, and you reschedule missed sessions yourself. Premium has unlimited generations, keeps your schedule updated automatically, moves missed sessions for you, and shows more detailed plan insights.',
      },
    ],
  },
  {
    title: 'Your Data',
    questions: [
      {
        question: 'Is my progress saved?',
        answer:
          'Yes. Your data syncs to your account automatically while the app is open, so it is there on any phone you sign in to. You can also sync now or export all your data from Settings › Data & Privacy.',
      },
      {
        question: 'How do I clear my data?',
        answer:
          'In Settings › Data & Privacy: Clear study history removes past sessions only; Clear subjects & study data removes all subjects, exams, tasks and sessions; Clear all app data also resets Reti and your settings. The last two ask you to confirm twice.',
      },
    ],
  },
];

export default function HelpScreen() {
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);

  const toggleQuestion = (question: string) => {
    setExpandedQuestion((current) =>
      current === question ? null : question,
    );
  };

  return (
    <SettingsScaffold title="Help & Support">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          gap: spacing.lg,
          paddingBottom: spacing.xl,
        }}
      >
        <NeoBox
          backgroundColor={colors.terracotta}
          style={{
            padding: spacing.lg,
            gap: spacing.sm,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.semiBold,
              fontSize: 20,
            }}
          >
            How can we help?
          </Text>

          <Text>
            Find answers to common questions about areti and learn more
            about its features.
          </Text>

          <Text variant="caption" color={colors.ink}>
            Frequently Asked Questions
          </Text>
        </NeoBox>

        {faqSections.map((section) => (
          <View key={section.title} style={{ gap: spacing.md }}>
            <Text
              style={{
                fontFamily: fonts.semiBold,
                fontSize: 19,
              }}
            >
              {section.title}
            </Text>

            {section.questions.map((item) => {
              const isExpanded = expandedQuestion === item.question;

              return (
                <NeoBox
                  key={item.question}
                  style={{
                    padding: spacing.lg,
                    gap: spacing.sm,
                  }}
                >
                  <Pressable
                    onPress={() => toggleQuestion(item.question)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isExpanded }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: spacing.md,
                    }}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: fonts.semiBold,
                        fontSize: 15,
                      }}
                    >
                      {item.question}
                    </Text>

                    <Icon
                      name={isExpanded ? 'chevronDown' : 'chevronRight'}
                      size={20}
                      strokeWidth={2.5}
                    />
                  </Pressable>

                  {isExpanded && (
                    <View
                      style={{
                        borderTopWidth: 1,
                        borderTopColor: colors.line,
                        paddingTop: spacing.md,
                      }}
                    >
                      <Text
                        color={colors.ink}
                        style={{
                          fontSize: 14,
                          lineHeight: 22,
                        }}
                      >
                        {item.answer}
                      </Text>
                    </View>
                  )}
                </NeoBox>
              );
            })}
          </View>
        ))}

        <NeoBox
          backgroundColor={colors.page}
          style={{
            padding: spacing.lg,
            gap: spacing.sm,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.semiBold,
              fontSize: 17,
            }}
          >
            Still need help?
          </Text>

          <Text color={colors.ink}>
            If you encounter a problem that is not covered here, email the
            areti team:
          </Text>
          <Pressable
            onPress={() => emailSupport()}
            accessibilityRole="link"
            accessibilityLabel={`Email ${SUPPORT_EMAIL}`}
            hitSlop={8}>
            <Text style={{ fontFamily: fonts.semiBold, textDecorationLine: 'underline' }} color={colors.tealText}>
              {SUPPORT_EMAIL}
            </Text>
          </Pressable>
        </NeoBox>

        <View style={{ alignItems: 'center', paddingTop: spacing.md }}>
          <Text variant="caption" color={colors.muted}>
            areti · Version {Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
        </View>
      </ScrollView>
    </SettingsScaffold>
  );
}
