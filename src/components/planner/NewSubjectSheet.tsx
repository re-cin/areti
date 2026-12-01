
import { NeoBox } from '@/components/ui/NeoBox';
import { NeoButton } from '@/components/ui/NeoButton';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { SubjectColorModal } from '@/components/settings/SubjectColorModal';
import { addSubject } from '@/db/queries/subjects';
import { useSubjects } from '@/hooks/useSubjects';
import { SUBJECT_NAME_TAKEN, subjectNameTaken } from '@/features/subjects/subjectName';
import { borders, colors, spacing } from '@/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import {
  Animated,
  Alert,
  BackHandler,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

/** Seven quick picks in the sheet; the "…" circle after them opens all the presets. */
const SUBJECT_COLORS: readonly string[] = colors.subjectPalette.slice(0, 7);

type Props = {
  visible: boolean;
  onClose: () => void;
  onCreated: (subjectId: string) => void;
  /** Draw the sheet straight into the screen instead of a pop-up Modal (used by the
   *  New Subject screen, which is itself shown over the screen that opened it). */
  inline?: boolean;
};

export function NewSubjectSheet({ visible, onClose, onCreated, inline = false }: Props) {
  const { subjects } = useSubjects();

  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  const [sheetH, setSheetH] = useState(520);
  // Keyboard height: the sheet rides up on top of the keyboard instead of hiding under it.
  // (KeyboardAvoidingView did nothing on Android in edge-to-edge mode, where the screen no longer
  // shrinks for the keyboard.)
  const [keyboardLift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const move = (to: number, duration?: number) =>
      Animated.timing(keyboardLift, {
        toValue: to,
        duration: duration ?? 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      move(e.endCoordinates.height, ios ? e.duration : undefined),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) =>
      move(0, ios ? e.duration : undefined),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [keyboardLift]);

  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SUBJECT_COLORS[0]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [customColorOpen, setCustomColorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const unused = colors.subjectPalette.find(
        c => !subjects.some(s => s.color.toLowerCase() === c.toLowerCase()),
      );
      setName('');
      setColor(unused ?? SUBJECT_COLORS[0]);
      setPaletteOpen(false);
      setCustomColorOpen(false);
      setMounted(true);
    }
  }

  useEffect(() => {
    if (visible) {
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    } else {
      // Always remove the sheet once it is closed. It used to wait for `finished`, but closing
      // also hides the keyboard, which resizes the sheet and interrupts the animation
      // (finished = false): the sheet then stayed mounted with its invisible full-screen backdrop
      // over the screen, so nothing under it (like Set Exam's "+ New Sub") could be tapped again.
      Animated.timing(progress, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
      const done = setTimeout(() => setMounted(false), 220);
      return () => clearTimeout(done);
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function close() {
    Keyboard.dismiss();
    setCustomColorOpen(false);
    onClose();
  }

  useEffect(() => {
    if (!visible) return;

    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });

    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Names are unique (case doesn't matter); checked as you type.
  const nameTaken = subjectNameTaken(name, subjects);
  const valid = name.trim().length > 0 && !nameTaken;

  const submit = async () => {
    if (!valid || saving) return;

    setSaving(true);

    try {
      const id = await addSubject({
        name: name.trim(),
        color,
      });

      onCreated(id);
      close();
    } catch (error) {
      Alert.alert('Could not add subject', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  const layer = (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: progress }]}
        pointerEvents={visible ? 'auto' : 'none'}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={close}
        />
      </Animated.View>

      <Animated.View
        style={[styles.kav, { transform: [{ translateY: Animated.multiply(keyboardLift, -1) }] }]}
        pointerEvents="box-none"
      >
        <Animated.View
          onLayout={(e) => setSheetH(e.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [sheetH, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.titleRow}>
            <Text variant="title" style={{ fontSize: 22 }}>
              New Subject
            </Text>

            <Pressable onPress={close} hitSlop={12}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>

          <Text variant="smallStrong" style={styles.label}>
            Subject Name
          </Text>

          <TextField
            value={name}
            onChangeText={setName}
            placeholder="e.g. Physics"
            autoCapitalize="characters"
            returnKeyType="done"
            right={
              <Pressable
                onPress={() => setPaletteOpen((o) => !o)}
                hitSlop={8}
                accessibilityLabel="Pick a color"
              >
                {({ pressed }) => (
                  <View
                    style={{
                      transform: pressed
                        ? [{ translateX: 2 }, { translateY: 2 }]
                        : [],
                    }}
                  >
                    <NeoBox
                      offset={2}
                      shadow={!pressed}
                      radius={16}
                      backgroundColor={color}
                      style={styles.paletteBtn}
                    >
                      <Ionicons
                        name="color-palette-outline"
                        size={16}
                        color={getContrastColor(color)}
                      />
                    </NeoBox>
                  </View>
                )}
              </Pressable>
            }
          />
          {nameTaken && (
            <Text variant="caption" color={colors.dangerDark} style={{ marginTop: 4 }} accessibilityLiveRegion="polite">
              {SUBJECT_NAME_TAKEN}
            </Text>
          )}

          {paletteOpen && (
            <View style={styles.swatches}>
              {/* A color picked from "…" that isn't a quick pick shows first, so the choice stays visible. */}
              {(SUBJECT_COLORS.some((c) => c.toLowerCase() === color.toLowerCase())
                ? SUBJECT_COLORS
                : [color, ...SUBJECT_COLORS.slice(0, 6)]
              ).map((c) => (
                <Pressable
                  key={c}
                  onPress={() => {
                    setColor(c);
                    setPaletteOpen(false);
                  }}
                  style={[styles.swatch, { backgroundColor: c }]}
                >
                  {c.toLowerCase() === color.toLowerCase() && (
                    <Ionicons
                      name="checkmark"
                      size={16}
                      color={getContrastColor(c)}
                    />
                  )}
                </Pressable>
              ))}

              <Pressable
                onPress={() => {
                  setPaletteOpen(false);
                  setCustomColorOpen(true);
                }}
                style={[
                  styles.swatch,
                  { backgroundColor: colors.white },
                ]}
                accessibilityRole="button"
                accessibilityLabel="More colors"
              >
                <Ionicons
                  name="ellipsis-horizontal"
                  size={18}
                  color={colors.ink}
                />
              </Pressable>
            </View>
          )}


          <View style={{ marginTop: spacing.lg }}>
            <NeoButton
              label="Add Subject"
              backgroundColor={colors.teal}
              icon={
                <Ionicons
                  name="add-circle-outline"
                  size={22}
                  color={colors.ink}
                />
              }
              disabled={!valid || saving}
              onPress={submit}
            />
          </View>
        </Animated.View>
      </Animated.View>

      <SubjectColorModal
        visible={customColorOpen}
        subjectName={name.trim() || 'New Subject'}
        current={color}
        onPick={(selectedColor) => {
          setColor(selectedColor);
          setCustomColorOpen(false);
        }}
        onClose={() => setCustomColorOpen(false)}
      />
    </View>
  );
  if (inline) return layer;
  // A real pop-up layer (Modal), so the sheet is above the whole app, whichever screen opens it.
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {layer}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  kav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.sheetRaised,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: 10,
    paddingBottom: spacing.xl,
    gap: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.mutedSoft,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    marginTop: 8,
  },
  paletteBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 4,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: borders.thin,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

function getContrastColor(backgroundColor: string): string {
  const hex = backgroundColor.replace('#', '');

  if (!/^[0-9A-Fa-f]{6}$/.test(hex)) {
    return colors.ink;
  }

  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const linearize = (value: number) =>
    value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);

  const luminance =
    0.2126 * linearize(r) +
    0.7152 * linearize(g) +
    0.0722 * linearize(b);

  return luminance > 0.179 ? colors.ink : colors.white;
}
