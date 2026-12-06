import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { theme } from '../../theme/theme';
import { AppButton } from '../ui/AppButton';

export interface CallNoteDialogProps {
  visible: boolean;
  mode: 'create' | 'edit';
  initialText: string;
  onClose: () => void;
  onSave: (text: string) => void;
}

export const CallNoteDialog: React.FC<CallNoteDialogProps> = React.memo(
  ({ visible, mode, initialText, onClose, onSave }) => {
    const [text, setText] = useState(initialText);
    const [errorText, setErrorText] = useState<string | null>(null);

    useEffect(() => {
      if (visible) {
        setText(initialText);
        setErrorText(null);
      }
    }, [initialText, visible]);

    const handleSubmit = (): void => {
      const trimmed = text.trim();
      if (trimmed.length === 0) {
        setErrorText('Please enter a note before saving.');
        return;
      }
      onSave(trimmed);
    };

    return (
      <Modal
        animationType="fade"
        transparent
        visible={visible}
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

          <View style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.title}>
                {mode === 'edit' ? 'Edit Call Note' : 'Add Call Note'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
              >
                <MaterialIcons name="close" size={20} color={theme.colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.body}>
              <Text style={styles.label}>Call Note</Text>
              <TextInput
                autoFocus
                multiline
                numberOfLines={4}
                placeholder="Add pricing quote, dispatch update, or follow-up..."
                placeholderTextColor={theme.colors.textOutline}
                style={[styles.input, Boolean(errorText) && styles.inputError]}
                value={text}
                onChangeText={(value) => {
                  setText(value);
                  if (errorText) {
                    setErrorText(null);
                  }
                }}
              />
              {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

              <View style={styles.actions}>
                <AppButton
                  label="Cancel"
                  variant="ghost"
                  onPress={onClose}
                  height={44}
                />
                <AppButton
                  label="Save Note"
                  variant="primary"
                  onPress={handleSubmit}
                  height={44}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

CallNoteDialog.displayName = 'CallNoteDialog';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.dialogScrim,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.spaceLg,
    ...theme.shadows.level3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...theme.typography.headlineSm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  body: {
    marginTop: 18,
    gap: theme.spacing.spaceSm,
  },
  label: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  input: {
    minHeight: 96,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: theme.spacing.gutterSm,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: theme.colors.dangerCritical,
    borderWidth: 1.5,
  },
  errorText: {
    ...theme.typography.labelSm,
    color: theme.colors.dangerCritical,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.gutterSm,
    marginTop: theme.spacing.spaceSm,
  },
});
