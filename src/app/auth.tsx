import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { router, useLocalSearchParams } from 'expo-router';
import { PasswordField } from '@/components/auth/PasswordField';
import { Wordmark } from '@/components/brand/Wordmark';
import { NeoButton } from '@/components/ui/NeoButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';
import { AuthError, cleanPassword, MIN_PASSWORD_LENGTH, resendSignUpCode, signIn, signUp } from '@/lib/auth';
import { DISPLAY_NAME_MAX, displayNameProblem } from '@/lib/displayName';
import { showWelcome } from '@/lib/welcome';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { colors, fonts } from '@/theme';

const MASCOT = require('../../assets/images/areti-mascot.png');

const MODES = ['Sign In', 'Sign Up'] as const;
type Mode = (typeof MODES)[number];

/** How far the curved bottom of the teal header dips below its straight sides. */
const CURVE_DEPTH = 60;
const MIN_PASSWORD = MIN_PASSWORD_LENGTH;

/**
 * Sign In / Sign Up (email only; Google and Apple are left out for now).
 * Accounts are stored locally in SQLite (see src/db/queries/accounts.ts).
 */
export default function Auth() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [headerHeight, setHeaderHeight] = useState(0);

  const [mode, setMode] = useState<Mode>('Sign In');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isSignUp = mode === 'Sign Up';
  // Keep the focused field visible above the phone keyboard.
  const { scrollRef, onScroll, onFocus, keyboardPadding } = useKeyboardAwareScroll();

  // Arrival: everything fades (and slides slightly) in. When coming from the onboarding
  // animation, Reti is already standing in this exact spot, so it stays solid.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromOnboarding = from === 'onboarding';
  const [fade] = useState(() => new Animated.Value(0));
  // Reti floats gently up and down (same as the Welcome page). Starts at rest, so the
  // hand-off from the onboarding animation stays seamless.
  const [float] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return fade.setValue(1);
      Animated.timing(fade, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(float, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(float, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [fade, float]);
  const fadeStyle = { opacity: fade };
  const floatStyle = { transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] };
  const riseStyle = {
    opacity: fade,
    transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setPassword('');
    setConfirm('');
  };

  const submit = async () => {
    if (busy) return;
    const problem = validate({ displayName, email, password, confirm, isSignUp });
    setError(problem);
    if (problem) return;

    setBusy(true);
    const started = Date.now();
    try {
      if (isSignUp) await signUp(email, password, displayName);
      else await signIn(email, password);
      if (__DEV__) console.log(`[auth] ${isSignUp ? 'sign up' : 'sign in'} took ${Date.now() - started} ms`);
      if (isSignUp) {
        router.replace('/welcome'); // new account: welcome page, then the Planner
      } else {
        router.replace('/planner');
        showWelcome();
      }
    } catch (e) {
      if (e instanceof AuthError && e.code === 'confirm-email') {
        // Sign up: Supabase just emailed the code. Sign in before confirming: send a fresh one.
        if (!isSignUp) await resendSignUpCode(email).catch(() => {});
        router.push({ pathname: '/verify-email', params: { email: email.trim() } });
        return;
      }
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };


  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingBottom: keyboardPadding }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}>
        {/* Teal header: mascot + wordmark */}
        <View
          style={[styles.header, { paddingTop: insets.top + 14 }]}
          onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
          {headerHeight > 0 && (
            <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} pointerEvents="none">
              <Svg width={width} height={headerHeight}>
                <Path d={headerPath(width, headerHeight)} fill={colors.welcomeTeal} />
              </Svg>
            </Animated.View>
          )}
          <Animated.Image
            source={MASCOT}
            style={[styles.mascot, fromOnboarding ? null : fadeStyle, floatStyle]}
            accessibilityLabel="Reti the ghost"
          />
          <Animated.View style={[styles.wordmark, fadeStyle]}>
            <Wordmark width={133} backgroundColor={colors.welcomeTeal} />
          </Animated.View>
        </View>

        {/* Form */}
        <Animated.View style={[styles.form, riseStyle]}>
          <SegmentedControl options={MODES} value={mode} onChange={switchMode} />

          {isSignUp && (
            <>
              <Text style={[styles.label, styles.firstLabel]}>Display name</Text>
              <TextField
                onFocus={onFocus}
                value={displayName}
                onChangeText={(t) => { setDisplayName(t); setError(null); }}
                placeholder="What should we call you?"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                maxLength={DISPLAY_NAME_MAX}
                returnKeyType="next"
              />
            </>
          )}

          <Text style={[styles.label, isSignUp ? null : styles.firstLabel]}>Email address</Text>
          <TextField
            onFocus={onFocus}
            value={email}
            onChangeText={(t) => { setEmail(t); setError(null); }}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
          />

          <View style={styles.labelRow}>
            <Text style={styles.label}>{isSignUp ? 'New password' : 'Password'}</Text>
            {!isSignUp && (
              <Pressable
                hitSlop={8}
                onPress={() => router.push({ pathname: '/forgot-password', params: { email } })}>
                <Text style={styles.forgot}>Forgot?</Text>
              </Pressable>
            )}
          </View>
          <PasswordField
            onFocus={onFocus}
            value={password}
            onChangeText={(t) => { setPassword(t); setError(null); }}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            textContentType={isSignUp ? 'newPassword' : 'password'}
            returnKeyType={isSignUp ? 'next' : 'done'}
            onSubmitEditing={isSignUp ? undefined : submit}
          />

          {isSignUp && (
            <>
              <Text style={styles.label}>Re-enter password</Text>
              <PasswordField
                onFocus={onFocus}
                value={confirm}
                onChangeText={(t) => { setConfirm(t); setError(null); }}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={submit}
              />
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          <NeoButton
            label={busy ? (isSignUp ? 'Creating account…' : 'Signing in…') : mode}
            disabled={busy}
            onPress={submit}
            backgroundColor={colors.buttonPeach}
            textVariant="heading"
            contentStyle={styles.buttonFace}
            style={styles.button}
          />
        </Animated.View>

        <View style={styles.spacer} />

        {/* Legal */}
        <Animated.Text style={[styles.legal, { paddingBottom: Math.max(insets.bottom, 16) }, fadeStyle]}>
          By continuing, you agree to our{' '}
          {/* TODO: link these once the pages exist. */}
          <Text style={styles.legalLink}>Terms of Service</Text> and{' '}
          <Text style={styles.legalLink}>Privacy Policy</Text>.
        </Animated.Text>
      </ScrollView>
    </View>
  );
}

function validate({
  displayName,
  email,
  password,
  confirm,
  isSignUp,
}: {
  displayName: string;
  email: string;
  password: string;
  confirm: string;
  isSignUp: boolean;
}): string | null {
  if (isSignUp) {
    const nameProblem = displayNameProblem(displayName);
    if (nameProblem) return nameProblem;
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.';
  const pw = cleanPassword(password);
  if (!pw) return 'Enter your password.';
  if (isSignUp && pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  if (isSignUp && pw !== cleanPassword(confirm)) return "Passwords don't match.";
  return null;
}

function errorMessage(e: unknown) {
  if (!(e instanceof AuthError)) return 'Something went wrong. Please try again.';
  switch (e.code) {
    case 'email-taken':
      return 'An account with this email already exists. Sign in instead.';
    case 'wrong-credentials':
      return 'Wrong email or password.';
    case 'confirm-email':
      return 'Enter the code we emailed you to finish creating your account.';
    case 'weak-password':
      return 'That password is too weak. Try a longer one with letters and numbers.';
    case 'rate-limited':
      return 'Too many tries for now. Wait a minute, then try again.';
    case 'offline':
      return "Can't reach the server. Check your internet connection and try again.";
    case 'not-configured':
      return 'Accounts are not set up yet (missing Supabase settings in .env).';
    default:
      return e.message || 'Something went wrong. Please try again.';
  }
}

/** Rectangle whose bottom edge is a circular arc dipping CURVE_DEPTH below the sides. */
function headerPath(w: number, h: number) {
  const sideBottom = h - CURVE_DEPTH;
  const r = ((w / 2) ** 2 + CURVE_DEPTH ** 2) / (2 * CURVE_DEPTH);
  return `M0 0 H${w} V${sideBottom} A${r} ${r} 0 0 1 0 ${sideBottom} Z`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.splash,
  },
  content: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    paddingBottom: 56,
  },
  mascot: {
    width: 105,
    height: 123,
  },
  wordmark: {
    marginTop: -2,
  },
  form: {
    paddingHorizontal: 22,
    paddingTop: 24,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.ink,
    marginTop: 16,
    marginBottom: 7,
  },
  firstLabel: {
    marginTop: 20,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  forgot: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: colors.terracottaDark,
    marginBottom: 7,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.dangerDark,
    marginTop: 10,
  },
  button: {
    marginTop: 20,
  },
  buttonFace: {
    paddingVertical: 13,
  },
  spacer: {
    flex: 1,
    minHeight: 32,
  },
  legal: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.inkSoft,
    textAlign: 'center',
    paddingHorizontal: 48,
  },
  legalLink: {
    fontFamily: fonts.semiBold,
    color: colors.ink,
    textDecorationLine: 'underline',
  },
});
