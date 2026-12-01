import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { ExpressionId } from '@/features/pet';
import { MiniGhost, stillHeight } from './MiniGhost';

type Props = {
  /** The box Reti is fitted into (he keeps his shape, centered). */
  width: number;
  height: number;
  expression?: ExpressionId;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * The current Reti model, standing still and smiling. Used wherever Reti is decoration (onboarding,
 * sign-in, Premium) instead of the old mascot picture. Pop-ups that show Reti use the live PetGhost.
 */
export function RetiStill({ width, height, expression = 'slightlyHappy', style, accessibilityLabel = 'Reti the ghost' }: Props) {
  const ghostWidth = Math.min(width, (height * width) / stillHeight(width));
  return (
    <View style={[{ width, height, alignItems: 'center', justifyContent: 'center' }, style]} accessible accessibilityLabel={accessibilityLabel}>
      <MiniGhost expression={expression} width={ghostWidth} />
    </View>
  );
}
