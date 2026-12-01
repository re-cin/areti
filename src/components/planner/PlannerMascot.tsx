import { Text } from '@/components/ui/Text';
import { DEFAULT_GHOST, getGhost } from '@/features/pet/petRepo';
import { useDbQuery } from '@/lib/useDbQuery';
import { colors } from '@/theme';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { PetGhost } from '@/components/pet/PetGhost';
import { usePetView } from '@/hooks/usePetView';

/** Width passed to PetGhost; the ghost is GHOST_W × 40/32 tall. Half of him hides behind the task sheet. */
const GHOST_W = 80;
const GHOST_SIZE = (GHOST_W * 40) / 32;

/**
 * Reti peeking halfway over the task sheet with his live mood (same as the Reti tab), beside his real
 * level and XP. Tapping him opens the Reti tab.
 */
export function PlannerMascot() {
  // Re-reads when the Planner is shown and after any data change (a finished focus block, a sync).
  const ghost = useDbQuery(getGhost, DEFAULT_GHOST);
  const pet = usePetView();
  return (
    <View style={styles.mascotRow}>
      <View style={styles.levelBox}>
        <Text variant="captionStrong" color={colors.white}>LVL {ghost.level}</Text>
        <Text variant="caption" color={colors.white}>{ghost.label}</Text>
      </View>
      <View style={styles.mascot}>
        <PetGhost expression={pet.expression.id} overlay={pet.overlay} customUrl={pet.custom?.url} width={GHOST_W}
          onPress={() => router.navigate('/reti')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mascotRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginTop: 8,
    height: 56,
    gap: 16,
  },
  // Black box with white text, lifted a little off the sheet's edge.
  levelBox: {
    alignItems: 'flex-end',
    backgroundColor: colors.ink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  // Only the top half shows: the rest tucks behind the task sheet below.
  mascot: {
    width: GHOST_SIZE,
    height: GHOST_SIZE,
    marginBottom: -GHOST_SIZE / 2,
  },
});
