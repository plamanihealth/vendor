import { MaterialIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { z } from 'zod';

import type { CreateContactInput } from '../../models/Vendor';
import { useVendorStore } from '../../store/useVendorStore';
import { theme } from '../../theme/theme';
import { normalizePhoneNumber } from '../../utils/phoneNormalizer';
import { AppButton } from '../ui/AppButton';
import { AppInput } from '../ui/AppInput';

const vendorFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter contact name (at least 2 characters)'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val.replace(/\D/g, '').length >= 10,
      'Enter a valid 10+ digit phone number'
    ),
  memoryTag: z.string().trim().optional(),
});

type VendorFormValues = z.infer<typeof vendorFormSchema>;

export interface AddVendorDialogProps {
  visible: boolean;
  mode?: 'create' | 'edit';
  vendorId?: string;
  initialValues?: {
    name: string;
    phone: string;
    memoryTag?: string;
  };
  onClose: () => void;
  onSave: (input: CreateContactInput) => Promise<void>;
}

export const AddVendorDialog: React.FC<AddVendorDialogProps> = React.memo(
  ({ visible, mode = 'create', vendorId, initialValues, onClose, onSave }) => {
    const isEdit = mode === 'edit';

    const {
      control,
      handleSubmit,
      reset,
      setError,
      formState: { errors, isSubmitting },
    } = useForm<VendorFormValues>({
      resolver: zodResolver(vendorFormSchema),
      defaultValues: {
        name: initialValues?.name ?? '',
        phone: initialValues?.phone ?? '',
        memoryTag: initialValues?.memoryTag ?? '',
      },
    });

    useEffect(() => {
      if (visible) {
        reset({
          name: initialValues?.name ?? '',
          phone: initialValues?.phone ?? '',
          memoryTag: initialValues?.memoryTag ?? '',
        });
      } else {
        reset({ name: '', phone: '', memoryTag: '' });
      }
    }, [
      initialValues?.memoryTag,
      initialValues?.name,
      initialValues?.phone,
      reset,
      visible,
    ]);

    const onSubmit = async (values: VendorFormValues): Promise<void> => {
      const normalized = normalizePhoneNumber(values.phone);
      if (normalized.int64String) {
        const existingContacts = useVendorStore.getState().contacts;
        const duplicate = existingContacts.find(
          (item) =>
            item.phoneInt64 === normalized.int64String &&
            (!isEdit || item.id !== vendorId)
        );
        if (duplicate) {
          setError('phone', {
            type: 'manual',
            message: `This phone number is already saved for ${duplicate.name}.`,
          });
          return;
        }
      }

      try {
        await onSave({
          name: values.name,
          phone: values.phone,
          memoryTag: values.memoryTag,
        });
      } catch (error) {
        setError('phone', {
          type: 'manual',
          message:
            error instanceof Error
              ? error.message
              : 'Unable to save contact with this phone number.',
        });
      }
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
                {isEdit ? 'Edit Contact' : 'Add New Contact'}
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

            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.form}>
                <Controller
                  control={control}
                  name="name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AppInput
                      label="Contact Name"
                      required
                      placeholder="e.g., Rahul Sharma or Apex Supplies"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      errorText={errors.name?.message}
                      autoCapitalize="words"
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AppInput
                      label="Phone Number"
                      required
                      placeholder="+91 98765 43210"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      errorText={errors.phone?.message}
                      keyboardType="phone-pad"
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="memoryTag"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AppInput
                      label="Memory Tag (Private to you)"
                      helperText="Add a quick tag so you always remember who this contact is."
                      placeholder="e.g., VIP client, Tuesday delivery"
                      value={value ?? ''}
                      onChangeText={onChange}
                      onBlur={onBlur}
                    />
                  )}
                />

                <View style={styles.actions}>
                  <AppButton
                    label="Cancel"
                    variant="ghost"
                    onPress={onClose}
                    height={44}
                  />
                  <AppButton
                    label={isEdit ? 'Update Contact' : 'Save Contact'}
                    variant="primary"
                    loading={isSubmitting}
                    onPress={handleSubmit(onSubmit)}
                    height={44}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

AddVendorDialog.displayName = 'AddVendorDialog';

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
    maxHeight: '90%',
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
  form: {
    marginTop: 20,
    gap: theme.spacing.spaceMd,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.gutterSm,
    marginTop: theme.spacing.spaceSm,
  },
});
