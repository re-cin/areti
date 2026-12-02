import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { borders, colors, radii } from '@/theme';

type Props = {
  /** 0..1 */
  progress: number;
  color: string;
  height?: number;
  /** Two colors for a left-to-right gradient fill (overrides `color`). */
  gradient?: readonly [string, string];
  /** Outline thickness. Defaults to the thin border. */
  borderWidth?: number;
  /** Gap between the outline and the fill (the Reti bars use 4). */
  inset?: number;
};

/** How long the fill takes to slide to a new value (also from empty when the bar first shows). */
const SLIDE_MS = 700;

/** Outlined horizontal bar; `progress` is 0..1. The fill slides smoothly to each new value. */
export function ProgressBar({ progress, color, height = 14, gradient, borderWidth = borders.thin, inset = 0 }: Props) {
  const target = Math.max(0, Math.min(1, progress));
  const [inner, setInner] = useState(0); // fill track width in px, known after layout
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(target, { duration: SLIDE_MS, easing: Easing.out(Easing.cubic) });
  }, [target, shown]);
  const slide = useAnimatedStyle(() => ({ width: inner * shown.value }));

  const fill = { height: '100%' as const, borderRadius: radii.pill, overflow: 'hidden' as const };
  return (
    <View
      onLayout={(e) => setInner(Math.max(0, e.nativeEvent.layout.width - 2 * (borderWidth + inset)))}
      style={{
        height,
        borderRadius: radii.pill,
        borderWidth,
        borderColor: colors.ink,
        backgroundColor: colors.white,
        overflow: 'hidden',
        padding: inset,
      }}>
      <Animated.View style={[fill, slide, !gradient && { backgroundColor: color }]}>
        {/* The gradient stretches with the fill, as before. */}
        {gradient && <LinearGradient colors={gradient} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ width: '100%', height: '100%' }} />}
      </Animated.View>
    </View>
  );
}
