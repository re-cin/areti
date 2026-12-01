import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { NeoBox } from '@/components/ui/NeoBox';
import { NeoButton } from '@/components/ui/NeoButton';
import { TextField } from '@/components/ui/TextField';
import { colors, fonts, spacing } from '@/theme';

const MAX_LENGTH = 40;

type Props = {
  visible: boolean;
  initialName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
  title?: string;
  placeholder?: string;
  /** Checked as you type: a message (e.g. "already exists") blocks Save and shows under the field. */
  validate?: (name: string) => string | null;
};

/** Small centered card for changing the display name. */
export function EditNameModal(props: Props) {
  // A fresh key each time it opens resets the field to initialName.
  return <EditNameForm key={`${props.visible}:${props.initialName}`} {...props} />;
}

function EditNameForm({ visible, initialName, onCancel, onSave, title = 'Edit name', placeholder = 'Your name', validate }: Props) {
  const [name, setName] = useState(initialName);

  const trimmed = name.trim();
  const problem = trimmed ? validate?.(trimmed) ?? null : null;
  const save = () => trimmed && !problem && onSave(trimmed);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close" />
        <NeoBox backgroundColor={colors.white} style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={placeholder}
            autoFocus
            autoCapitalize="words"
            maxLength={MAX_LENGTH}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          {problem && <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text>}
          <View style={styles.buttons}>
            <NeoButton label="Cancel" onPress={onCancel} backgroundColor={colors.white} style={styles.button} />
            <NeoButton
              label="Save"
              onPress={save}
              disabled={!trimmed || Boolean(problem)}
              backgroundColor={colors.terracotta}
              style={styles.button}
            />
          </View>
        </NeoBox>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    color: colors.ink,
  },
  problem: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.dangerDark,
    marginTop: -6,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  button: {
    flex: 1,
  },
});
