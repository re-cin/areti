import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, fonts } from '@/theme';

const DOT = 30;
const MOVE_MS = 320;

/**
 * The bottom tabs. One terracotta circle sits behind the active icon; switching tabs slides it to
 * the new icon, stretching a little on the way (a small morph) and settling back into a circle.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets, icons }: BottomTabBarProps & { icons: Record<string, IconName> }) {
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const slot = count ? width / count : 0;
  const centre = (i: number) => slot * i + slot / 2 - DOT / 2;

  const x = useSharedValue(0);
  const stretch = useSharedValue(0);
  const placed = width > 0;
  const first = useRef(true);
  useEffect(() => {
    if (!width) return;
    if (first.current) { first.current = false; x.value = centre(state.index); return; } // first layout: no animation
    x.value = withTiming(centre(state.index), { duration: MOVE_MS, easing: Easing.inOut(Easing.cubic) });
    stretch.value = withSequence(
      withTiming(1, { duration: MOVE_MS / 2, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: MOVE_MS / 2, easing: Easing.in(Easing.quad) }),
    );
    // centre() only depends on width and count, which are in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index, width, count]);
  const dot = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { scaleX: 1 + 0.7 * stretch.value }, { scaleY: 1 - 0.18 * stretch.value }],
  }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        height: 78,
        paddingTop: 8,
        paddingBottom: insets.bottom,
      }}>
      {placed && (
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 0, top: 8 + 6, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.terracotta }, dot]}
        />
      )}
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={onLongPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ width: 40, height: 30, alignItems: 'center', justifyContent: 'center' }}>
              {/* Until the bar has been measured, draw the circle in place so the first frame isn't empty. */}
              {focused && !placed && (
                <View style={{ position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2, top: 6, backgroundColor: colors.terracotta }} />
              )}
              <Icon name={icons[route.name] ?? 'calendar'} size={24} strokeWidth={1.8} />
            </View>
            <Text style={{ fontFamily: fonts.semiBold, fontSize: 11, marginTop: 6 }} color={colors.ink}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
