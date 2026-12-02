import { router } from 'expo-router';
import { createContext, use, useEffect, useRef, useState } from 'react';
import { BackHandler, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors } from '@/theme';

type Nav = {
  goBack: () => void;
  canGoBack: () => boolean;
  isFocused: () => boolean;
  setOptions: (options: { animation: 'none' }) => void;
};
type Args = {
  route: { name: string };
  options: { presentation?: string; animation?: string };
  navigation: unknown;
  children: React.ReactElement;
};

/** The animated Back of the overlay screen you're in (null outside one). */
const OverlayBack = createContext<(() => void) | null>(null);

/**
 * Back for buttons and code inside a screen: on an overlay screen it slides (or fades) the screen
 * out first, like Add Task; elsewhere it's a plain router.back().
 */
export function useBack(): () => void {
  return use(OverlayBack) ?? (() => router.back());
}

/** Screens that animate themselves out (Add Task has its own slide-out). */
const ANIMATES_ITSELF = new Set(['add-task']);

/**
 * Wraps every screen of a stack (pass `overlayScreenLayout` as the Stack's `screenLayout`).
 *
 * Works exactly like Add Task: screens shown over the one below (presentation 'transparentModal')
 * slide in natively. Going back (the screen's back button through useBack(), or Android's back
 * button / gesture) first slides the screen out to the right ourselves (fades it, for screens that
 * fade in), then closes it with the stack's own animation turned off, because on Android the
 * stack's close animation doesn't show. The screen below never moves.
 *
 * The page background is drawn here, not by the stack, so it slides away with the screen and the
 * screen below shows through.
 */
export function overlayScreenLayout({ route, options, navigation, children }: Args) {
  return <OverlayScreen name={route.name} options={options} navigation={navigation as Nav}>{children}</OverlayScreen>;
}

function OverlayScreen({ name, options, navigation, children }: {
  name: string; options: Args['options']; navigation: Nav; children: React.ReactElement;
}) {
  const { width } = useWindowDimensions();
  // Decided once, when the screen opens.
  const [kind] = useState<'slide' | 'fade' | null>(() =>
    options.presentation !== 'transparentModal' || ANIMATES_ITSELF.has(name) ? null
      : options.animation === 'slide_from_right' ? 'slide' : options.animation === 'fade' ? 'fade' : null);
  const x = useSharedValue(0);
  const shown = useSharedValue(1);
  const leaving = useRef(false);

  // Same as Add Task's goBack: the stack's own animation off, then close.
  const close = () => {
    navigation.setOptions({ animation: 'none' });
    requestAnimationFrame(() => { if (navigation.canGoBack()) navigation.goBack(); });
  };
  const back = () => {
    if (leaving.current) return;
    leaving.current = true;
    const done = (finished?: boolean) => { 'worklet'; if (finished) runOnJS(close)(); };
    if (kind === 'fade') shown.value = withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, done);
    else x.value = withTiming(width, { duration: 220 }, done); // Add Task's timing
  };

  // Android's back button / gesture: only the screen on top answers. (Pop-ups opened inside it,
  // like dropdowns, register later, so they close first.)
  const backRef = useRef(back);
  useEffect(() => { backRef.current = back; });
  useEffect(() => {
    if (!kind) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!navigation.isFocused()) return false;
      backRef.current();
      return true;
    });
    return () => sub.remove();
  }, [kind, navigation]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateX: x.value }, { scale: 0.92 + 0.08 * shown.value }],
  }));

  if (!kind) return children;
  return (
    <OverlayBack value={back}>
      <Animated.View style={[{ flex: 1, backgroundColor: colors.page }, style]}>{children}</Animated.View>
    </OverlayBack>
  );
}
