import { Pressable, View } from 'react-native';
import { PetGhost } from '@/components/pet/PetGhost';
import { Text } from '@/components/ui/Text';
import type { ExpressionId, Overlay } from '@/features/pet';
import { borders, colors, fonts, radii } from '@/theme';

const HINT = 'Double-tap for full screen';

/** Timer design 1: the terracotta dial (its shadow included, so the box is size + 6). */
export function TimerDial({ size, time, tag, onPress, hint = HINT }: {
  size: number; time: string; tag?: string; onPress?: () => void; hint?: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="timer" accessibilityHint={hint} style={{ width: size + 6, height: size + 6 }}>
      <View style={{ position: 'absolute', top: 6, left: 6, width: size, height: size, borderRadius: size / 2, backgroundColor: colors.ink }} />
      <View
        style={{
          width: size, height: size, borderRadius: size / 2, backgroundColor: colors.terracotta,
          borderWidth: borders.width + 0.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center',
        }}>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute', top: 14, left: 14, right: 14, bottom: 14, borderRadius: size,
            borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted,
          }}
        />
        <Text style={{ fontFamily: fonts.semiBold, fontSize: size * 0.26, lineHeight: size * 0.3 }}>{time}</Text>
        {tag && (
          <View style={{ backgroundColor: colors.ink, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 3 }}>
            <Text variant="label" color={colors.white} style={{ fontSize: Math.max(12, size * 0.04) }}>{tag}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Timer design 2: Reti, live, holding the time on his body. `size` = the ghost's square slot. */
export function RetiTimer({ size, time, tag, expression, overlay, customUrl, onPress }: {
  size: number; time: string; tag?: string;
  expression: ExpressionId; overlay?: Overlay; customUrl?: string; onPress?: () => void;
}) {
  return (
    <PetGhost expression={expression} overlay={overlay} customUrl={customUrl} width={(size * 32) / 40} onPress={onPress}
      bodyContent={<>
        <Text accessibilityRole="timer" color={colors.white}
          style={{ fontFamily: fonts.semiBold, fontSize: size * 0.135, lineHeight: size * 0.16, textShadowColor: colors.ink, textShadowRadius: 4 }}>
          {time}
        </Text>
        {tag && (
          <View style={{ backgroundColor: colors.white, borderRadius: radii.pill, paddingHorizontal: 12, paddingVertical: 2 }}>
            <Text variant="label" color={colors.ink} style={{ fontSize: Math.max(11, size * 0.035) }}>{tag}</Text>
          </View>
        )}
      </>} />
  );
}
