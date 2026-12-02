
import Constants from 'expo-constants';
import { Pressable, ScrollView, View } from 'react-native';
import { emailSupport, SUPPORT_EMAIL } from '@/lib/support';

import { SettingsScaffold } from '@/components/settings/SettingsScaffold';
import { NeoBox } from '@/components/ui/NeoBox';
import { Text } from '@/components/ui/Text';
import { colors, fonts, spacing } from '@/theme';

/** Last time these terms changed: update it with the text. */
const LAST_UPDATED = 'December 2, 2026';

const sections: { title: string; content: string; email?: boolean }[] = [
  {
    title: '1. Accepting these terms',
    content:
      'By creating an account or using areti, you agree to these Terms and Conditions. If you do not agree, please stop using the app. If you are under the age where you can agree to terms like these where you live, a parent or guardian must agree on your behalf.',
  },
  {
    title: '2. What areti is',
    content:
      'areti is a study companion. It lets you add subjects and exams, plans Pomodoro study sessions before your exams, times your focus sessions, tracks your study statistics and streak, and grows a virtual pet, Reti, as you study.',
  },
  {
    title: '3. Your account',
    content:
      'You need an account to use areti. Please give a valid email address, keep your password private, and do not let others use your account. You are responsible for what happens in your account. If you think someone else has access to it, change your password and contact us.',
  },
  {
    title: '4. Using areti fairly',
    content:
      'Use areti for your own studying. Do not try to break, overload or get around how the app works, access other people’s accounts or data, or use the app for anything unlawful. Do not upload a profile picture or enter names that are offensive or that you have no right to use.',
  },
  {
    title: '5. Your study data',
    content:
      'areti stores what you enter and do in the app: your subjects, exams, tasks, study plans and sessions, focus history, Reti’s progress, your settings, and your profile name, email and picture. It is saved on your phone and synced to your account so it is there when you sign in on another phone. It is used to run areti’s features. You can export a copy, clear parts of it or all of it in Settings › Data & Privacy, and delete your account in Settings › Account.',
  },
  {
    title: '6. Premium and payments',
    content:
      'Premium adds features such as unlimited study schedule generations, automatic schedule updates and automatic rescheduling of missed sessions. It is sold for a week, a month or a year at the prices shown in the app, with a lower price for students where offered. You pay once for the period through PayPal, on PayPal’s own page; areti never sees your card or bank details. Premium does not renew automatically: it ends when the period ends, and the app reminds you before it does. If something goes wrong with a payment, contact us.',
  },
  {
    title: '7. Study plans are a guide',
    content:
      'Study schedules, goals and reminders are suggestions to help you plan. They do not guarantee any grade or exam result, and you are responsible for checking your own exam dates and deciding how to prepare.',
  },
  {
    title: '8. Availability and changes to areti',
    content:
      'We work to keep areti running and your data safe, but we cannot promise the app will always be available or free of errors. Features may change, improve or be removed as the app develops, and syncing needs an internet connection.',
  },
  {
    title: '9. Ending your use',
    content:
      'You can stop using areti at any time and delete your account in Settings › Account, which deletes your data on every phone. We may suspend an account that breaks these terms.',
  },
  {
    title: '10. Changes to these terms',
    content:
      'We may update these terms as areti develops. The date at the top shows when they last changed. If you keep using areti after an update, you accept the new terms.',
  },
  {
    title: '11. Contact us',
    content: 'Questions about these terms, your account or a payment? Email the areti team:',
    email: true,
  },
];

export default function TermsScreen() {
  return (
    <SettingsScaffold title="Terms & Conditions">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          gap: spacing.lg,
          paddingBottom: spacing.xl,
        }}
      >
        <NeoBox
          backgroundColor={colors.terracotta}
          style={{ padding: spacing.lg, gap: spacing.sm }}
        >
          <Text
            style={{
              fontFamily: fonts.semiBold,
              fontSize: 20,
            }}
          >
            Welcome to areti!
          </Text>

          <Text>
            Please read these terms before using areti. They explain what the
            app does, what we expect from you, how your data and Premium
            payments work, and how to reach us.
          </Text>

          <Text variant="caption" color={colors.ink}>
            Last updated {LAST_UPDATED}
          </Text>
        </NeoBox>

        {sections.map((section) => (
          <NeoBox
            key={section.title}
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
              {section.title}
            </Text>

            <Text
              style={{
                fontSize: 14,
                lineHeight: 22,
              }}
              color={colors.ink}
            >
              {section.content}
            </Text>
            {section.email && (
              <Pressable onPress={() => emailSupport('areti terms')} accessibilityRole="link" accessibilityLabel={`Email ${SUPPORT_EMAIL}`} hitSlop={8}>
                <Text style={{ fontFamily: fonts.semiBold, textDecorationLine: 'underline' }} color={colors.tealText}>
                  {SUPPORT_EMAIL}
                </Text>
              </Pressable>
            )}
          </NeoBox>
        ))}

        <View style={{ alignItems: 'center', paddingTop: spacing.md }}>
          <Text variant="caption" color={colors.muted}>
            areti · Version {Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
        </View>
      </ScrollView>
    </SettingsScaffold>
  );
}
