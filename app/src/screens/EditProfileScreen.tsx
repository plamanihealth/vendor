import { MaterialIcons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { z } from 'zod';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { Avatar } from '../components/ui/Avatar';
import { InfoBanner } from '../components/ui/InfoBanner';
import { ServiceChip } from '../components/ui/ServiceChip';
import type { MainStackParamList } from '../navigation/types';
import { useAuthStore } from '../store/useAuthStore';
import { theme } from '../theme/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'EditProfile'>;

const editProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  companyName: z.string().trim().min(2, 'Company name is required'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val.replace(/\D/g, '').length >= 10,
      'Enter a valid 10+ digit phone number'
    ),
});

type EditProfileFormValues = z.infer<typeof editProfileSchema>;

export const EditProfileScreen: React.FC<Props> = ({ navigation }) => {
  const user = useAuthStore((state) => state.user);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const refreshProfile = useAuthStore((state) => state.refreshProfile);

  const [services, setServices] = useState<string[]>(user.services);
  const [servicesDirty, setServicesDirty] = useState(false);
  const [serviceDraft, setServiceDraft] = useState('');
  const [showSavedBanner, setShowSavedBanner] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      fullName: user.fullName,
      companyName: user.companyName,
      phone: user.phone,
    },
  });

  const watchedFullName = watch('fullName');

  useFocusEffect(
    useCallback(() => {
      setServicesDirty(false);
      void refreshProfile();
    }, [refreshProfile])
  );

  useEffect(() => {
    if (!isDirty) {
      reset({
        fullName: user.fullName,
        companyName: user.companyName,
        phone: user.phone,
      });
    }
    if (!servicesDirty) {
      setServices(user.services);
    }
  }, [isDirty, reset, servicesDirty, user.companyName, user.fullName, user.phone, user.services]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const handleAddService = useCallback(() => {
    const trimmed = serviceDraft.trim().slice(0, 60);
    if (!trimmed) {
      return;
    }
    setServicesDirty(true);
    setServices((prev) =>
      prev.some((item) => item.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed]
    );
    setServiceDraft('');
  }, [serviceDraft]);

  const handleRemoveService = useCallback((serviceToRemove: string) => {
    setServicesDirty(true);
    setServices((prev) => prev.filter((item) => item !== serviceToRemove));
  }, []);

  const onSubmit = async (values: EditProfileFormValues): Promise<void> => {
    setSaveError(null);
    const pendingDraft = serviceDraft.trim().slice(0, 60);
    const combinedServices =
      pendingDraft.length > 0 &&
      !services.some((item) => item.toLowerCase() === pendingDraft.toLowerCase())
        ? [...services, pendingDraft]
        : services;

    const finalServices = combinedServices
      .map((item) => item.trim().slice(0, 60))
      .filter((item) => item.length > 0)
      .slice(0, 30);

    try {
      const savedUser = await updateProfile({
        fullName: values.fullName,
        companyName: values.companyName,
        phone: values.phone,
        services: finalServices,
      });

      reset({
        fullName: savedUser.fullName,
        companyName: savedUser.companyName,
        phone: savedUser.phone,
      });
      setServices(savedUser.services);
      setServicesDirty(false);
      setServiceDraft('');

      setShowSavedBanner(true);
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = setTimeout(() => {
        setShowSavedBanner(false);
      }, 2500);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Unable to save profile changes.'
      );
    }
  };

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}
          >
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.avatarRow}>
            <Avatar
              name={watchedFullName || user.fullName}
              imageUri={user.avatarUrl}
              size="lg"
              tone="secondary"
            />
          </View>

          <View style={styles.form}>
            <Controller
              control={control}
              name="fullName"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Full Name"
                  placeholder="e.g., Pawan Kumar"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  errorText={errors.fullName?.message}
                  leftIcon={
                    <MaterialIcons
                      name="person"
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="companyName"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Company Name"
                  placeholder="e.g., Gauri Palace Manufacturing"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  errorText={errors.companyName?.message}
                  leftIcon={
                    <MaterialIcons
                      name="business"
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="Phone Number"
                  placeholder="+91 98765 43210"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  errorText={errors.phone?.message}
                  keyboardType="phone-pad"
                  leftIcon={
                    <MaterialIcons
                      name="call"
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  }
                />
              )}
            />

            <View style={styles.servicesSection}>
              <Text style={styles.servicesLabel}>Business Role / Services</Text>
              <Text style={styles.servicesHelper}>
                Add your role, specialty, or services you offer.
              </Text>

              <View style={styles.servicesBox}>
                {services.map((service) => (
                  <ServiceChip
                    key={service}
                    label={service}
                    variant="fixed"
                    onRemove={() => handleRemoveService(service)}
                  />
                ))}
                <View style={styles.serviceInputRow}>
                  <TextInput
                    placeholder="e.g., Clinic, Wholesale, Plumbing, Freelance"
                    placeholderTextColor={theme.colors.textOutline}
                    style={styles.serviceInput}
                    value={serviceDraft}
                    onChangeText={setServiceDraft}
                    onSubmitEditing={handleAddService}
                    returnKeyType="done"
                  />
                  {serviceDraft.trim().length > 0 ? (
                    <Pressable onPress={handleAddService} style={styles.addChipBtn}>
                      <MaterialIcons
                        name="add"
                        size={18}
                        color={theme.colors.onSecondary}
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          </View>

          {saveError ? (
            <View style={styles.errorBanner}>
              <MaterialIcons
                name="error-outline"
                size={18}
                color={theme.colors.dangerCritical}
              />
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </View>
          ) : null}

          {showSavedBanner ? (
            <InfoBanner
              iconName="check-circle"
              message="Profile changes saved"
              tone="success"
              style={styles.savedBanner}
            />
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <AppButton
            label={isSubmitting ? 'Saving...' : 'Save Changes'}
            variant="primary"
            loading={isSubmitting}
            style={styles.saveButton}
            onPress={handleSubmit(onSubmit)}
          />
        </View>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    height: 56,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.spaceSm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  headerTitle: {
    ...theme.typography.headlineSm,
    color: theme.colors.textPrimary,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.margin,
    paddingBottom: theme.spacing.spaceLg,
  },
  avatarRow: {
    alignItems: 'center',
    marginBottom: theme.spacing.spaceLg,
  },
  form: {
    gap: 20,
    marginBottom: theme.spacing.spaceLg,
  },
  servicesSection: {
    gap: 6,
  },
  servicesLabel: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  servicesHelper: {
    ...theme.typography.bodySm,
    color: theme.colors.textOutline,
    paddingHorizontal: theme.spacing.spaceXs,
  },
  servicesBox: {
    minHeight: 48,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: 10,
  },
  serviceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 150,
    gap: theme.spacing.spaceSm,
  },
  serviceInput: {
    flex: 1,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
    paddingVertical: 4,
  },
  addChipBtn: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBanner: {
    marginBottom: theme.spacing.spaceMd,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.dangerContainerSoft,
    borderWidth: 1,
    borderColor: theme.colors.dangerContainer,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: theme.spacing.gutterSm,
    marginBottom: theme.spacing.spaceMd,
  },
  errorBannerText: {
    ...theme.typography.bodySm,
    color: theme.colors.onDangerContainer,
    flex: 1,
  },
  footer: {
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceMd,
    backgroundColor: theme.colors.surfaceCard,
  },
  saveButton: {
    backgroundColor: theme.colors.secondary,
  },
});
