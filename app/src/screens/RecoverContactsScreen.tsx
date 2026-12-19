import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { InfoBanner } from '../components/ui/InfoBanner';
import { DuplicateContactPhoneError } from '../db/contactRepo';
import type { MyContact } from '../models/Vendor';
import type { MainStackParamList } from '../navigation/types';
import { useVendorStore } from '../store/useVendorStore';
import { theme } from '../theme/theme';
import { formatDateGroupFromIso, getInitials } from '../utils/formatters';

type Props = NativeStackScreenProps<MainStackParamList, 'RecoverContacts'>;

const AVATAR_BG_PALETTE: readonly string[] = [
  theme.colors.primary,
  theme.colors.actionBlue,
  theme.colors.success,
  theme.colors.warning,
  theme.colors.danger,
  theme.colors.textInfo,
];

function getAvatarBackgroundColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_BG_PALETTE[Math.abs(hash) % AVATAR_BG_PALETTE.length];
}

function formatDeletedLabel(deletedAt?: string | null): string {
  if (!deletedAt) {
    return 'Deleted recently';
  }
  const parsed = new Date(deletedAt);
  if (Number.isNaN(parsed.getTime())) {
    return 'Deleted recently';
  }
  const group = formatDateGroupFromIso(deletedAt);
  const timeText = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  if (group === 'TODAY') {
    return `Deleted Today, ${timeText}`;
  }
  if (group === 'YESTERDAY') {
    return `Deleted Yesterday, ${timeText}`;
  }
  const dateText = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `Deleted ${dateText}`;
}

export const RecoverContactsScreen: React.FC<Props> = ({ navigation }) => {
  const deletedContacts = useVendorStore((state) => state.deletedContacts);
  const recoverContacts = useVendorStore((state) => state.recoverContacts);
  const permanentlyDeleteContacts = useVendorStore(
    (state) => state.permanentlyDeleteContacts
  );

  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isSelectionMode) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setIsSelectionMode(false);
      setSelectedIds([]);
      return true;
    });
    return () => {
      subscription.remove();
    };
  }, [isSelectionMode]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const allSelected = useMemo(() => {
    if (deletedContacts.length === 0) {
      return false;
    }
    return deletedContacts.every((contact) => selectedIdSet.has(contact.id));
  }, [deletedContacts, selectedIdSet]);

  const enterSelectionMode = useCallback((contactId: string) => {
    setIsSelectionMode(true);
    setSelectedIds([contactId]);
  }, []);

  const toggleSelection = useCallback((contactId: string) => {
    setSelectedIds((prev) =>
      prev.includes(contactId)
        ? prev.filter((id) => id !== contactId)
        : [...prev, contactId]
    );
  }, []);

  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setSelectedIds([]);
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (allSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(deletedContacts.map((contact) => contact.id));
  }, [allSelected, deletedContacts]);

  const handleRecoverSelected = useCallback(async () => {
    if (selectedIds.length === 0) {
      return;
    }
    const idsToRecover = [...selectedIds];
    const count = idsToRecover.length;
    try {
      await recoverContacts(idsToRecover);
      setIsSelectionMode(false);
      setSelectedIds([]);
      showToast(
        count === 1 ? 'Contact recovered' : `Recovered ${count} contacts`
      );
    } catch (error) {
      if (error instanceof DuplicateContactPhoneError) {
        Alert.alert(
          'Cannot Recover Contact',
          error.message
        );
        return;
      }
      showToast('Unable to recover selected contacts');
    }
  }, [recoverContacts, selectedIds, showToast]);

  const handlePermanentDeleteSelected = useCallback(() => {
    if (selectedIds.length === 0) {
      return;
    }
    const idsToDelete = [...selectedIds];
    const count = idsToDelete.length;
    const noun = count === 1 ? 'contact' : 'contacts';
    Alert.alert(
      `Permanently delete ${count} ${noun}?`,
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setIsSelectionMode(false);
            setSelectedIds([]);
            void permanentlyDeleteContacts(idsToDelete)
              .then(() => {
                showToast(`Permanently deleted ${count} ${noun}`);
              })
              .catch(() => {
                showToast('Unable to delete selected contacts');
              });
          },
        },
      ]
    );
  }, [permanentlyDeleteContacts, selectedIds, showToast]);

  const renderItem = useCallback<ListRenderItem<MyContact>>(
    ({ item }) => {
      const isSelected = selectedIdSet.has(item.id);
      const avatarBgColor = isSelected
        ? theme.colors.actionBlue
        : getAvatarBackgroundColor(item.id || item.name);
      const subtitleParts = [
        item.phone,
        item.memoryTag.trim() || item.company.trim() || item.location?.trim() || '',
      ].filter((part) => part.length > 0);
      const deletedLabel = formatDeletedLabel(item.deletedAt);

      return (
        <Pressable
          accessibilityRole="button"
          accessibilityState={isSelectionMode ? { selected: isSelected } : undefined}
          onPress={isSelectionMode ? () => toggleSelection(item.id) : undefined}
          onLongPress={!isSelectionMode ? () => enterSelectionMode(item.id) : undefined}
          style={({ pressed }) => [
            styles.card,
            isSelected && styles.cardSelected,
            pressed && styles.cardPressed,
          ]}
        >
          <View style={[styles.avatarCircle, { backgroundColor: avatarBgColor }]}>
            {isSelected ? (
              <MaterialIcons name="check" size={18} color={theme.colors.onSecondary} />
            ) : (
              <Text style={styles.avatarInitials}>{getInitials(item.name)}</Text>
            )}
          </View>

          <View style={styles.cardContent}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.contactName}>
              {item.name}
            </Text>
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.subtitleText}>
              {subtitleParts.join(' · ')}
            </Text>
            <Text numberOfLines={1} style={styles.deletedMeta}>
              {deletedLabel}
            </Text>
          </View>
        </Pressable>
      );
    },
    [enterSelectionMode, isSelectionMode, selectedIdSet, toggleSelection]
  );

  const keyExtractor = useCallback((item: MyContact) => item.id, []);

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top', 'bottom']}>
      {isSelectionMode ? (
        <View style={styles.selectionHeader}>
          <View style={styles.selectionLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exit selection mode"
              onPress={exitSelectionMode}
              style={({ pressed }) => [
                styles.headerIconBtn,
                pressed && styles.headerIconPressed,
              ]}
            >
              <MaterialIcons name="close" size={22} color={theme.colors.textPrimary} />
            </Pressable>
            <Text numberOfLines={1} style={styles.selectionCountText}>
              {selectedIds.length} selected
            </Text>
          </View>

          <View style={styles.selectionActions}>
            <Pressable
              accessibilityRole="button"
              onPress={toggleSelectAll}
              style={({ pressed }) => [
                styles.compactAllBtn,
                pressed && styles.headerIconPressed,
              ]}
            >
              <Text numberOfLines={1} style={styles.compactAllText}>
                {allSelected ? 'None' : 'All'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Recover selected contacts"
              disabled={selectedIds.length === 0}
              onPress={() => {
                void handleRecoverSelected();
              }}
              style={({ pressed }) => [
                styles.recoverPillBtn,
                selectedIds.length === 0 && styles.disabledBtn,
                pressed && styles.recoverPillPressed,
              ]}
            >
              <MaterialIcons
                name="restore"
                size={15}
                color={theme.colors.onSecondary}
              />
              <Text numberOfLines={1} style={styles.recoverPillText}>
                Recover
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Permanently delete selected contacts"
              disabled={selectedIds.length === 0}
              onPress={handlePermanentDeleteSelected}
              style={({ pressed }) => [
                styles.deletePillBtn,
                selectedIds.length === 0 && styles.disabledBtn,
                pressed && styles.deletePillPressed,
              ]}
            >
              <MaterialIcons
                name="delete-outline"
                size={15}
                color={theme.colors.dangerCritical}
              />
              <Text numberOfLines={1} style={styles.deletePillText}>
                Delete
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.headerIconBtn,
              pressed && styles.headerIconPressed,
            ]}
          >
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Recover</Text>
        </View>
      )}

      {!isSelectionMode && deletedContacts.length > 0 ? (
        <View style={styles.hintRow}>
          <Text style={styles.hintText}>Long press to select</Text>
        </View>
      ) : null}

      <View style={styles.listContainer}>
        <FlashList
          data={deletedContacts}
          extraData={{ isSelectionMode, selectedIds }}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons
                  name="restore-from-trash"
                  size={28}
                  color={theme.colors.textSecondary}
                />
              </View>
              <Text style={styles.emptyTitle}>No deleted contacts</Text>
              <Text style={styles.emptySubtitle}>
                Contacts you remove appear here so you can restore or permanently delete them.
              </Text>
            </View>
          }
        />

        {toastMessage ? (
          <View pointerEvents="none" style={styles.toastWrapper}>
            <InfoBanner iconName="info-outline" message={toastMessage} tone="toast" />
          </View>
        ) : null}
      </View>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 60,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceSubtle,
  },
  headerTitle: {
    ...theme.typography.headlineMd,
    color: theme.colors.textPrimary,
  },
  selectionHeader: {
    height: 60,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.actionBlueTint,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  selectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  selectionCountText: {
    ...theme.typography.labelLg,
    color: theme.colors.textHeading,
    fontWeight: '700',
  },
  selectionActions: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  compactAllBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  compactAllText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  recoverPillBtn: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.royalBlue,
  },
  recoverPillPressed: {
    backgroundColor: theme.colors.actionBluePressed,
  },
  recoverPillText: {
    ...theme.typography.labelMd,
    color: theme.colors.onSecondary,
    fontWeight: '600',
  },
  deletePillBtn: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.dangerContainerSoft,
    borderWidth: 1,
    borderColor: theme.colors.dangerContainer,
  },
  deletePillPressed: {
    backgroundColor: theme.colors.dangerContainer,
  },
  deletePillText: {
    ...theme.typography.labelMd,
    color: theme.colors.dangerCritical,
    fontWeight: '600',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  hintRow: {
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: 2,
    backgroundColor: theme.colors.surface,
  },
  hintText: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
  },
  listContainer: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  listContent: {
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: 32,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.gutterSm,
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant40,
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: 11,
    marginBottom: theme.spacing.spaceSm,
    elevation: 0,
  },
  cardSelected: {
    backgroundColor: theme.colors.actionBlueTint,
    borderColor: theme.colors.actionBlue,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarInitials: {
    ...theme.typography.labelMd,
    fontWeight: '700',
    color: theme.colors.onSecondary,
  },
  cardContent: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  contactName: {
    ...theme.typography.bodyMd,
    fontWeight: '700',
    color: theme.colors.textHeading,
  },
  subtitleText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  deletedMeta: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: theme.spacing.spaceLg,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.gutterSm,
  },
  emptyTitle: {
    ...theme.typography.labelLg,
    color: theme.colors.textPrimary,
  },
  emptySubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  toastWrapper: {
    position: 'absolute',
    bottom: 16,
    left: theme.spacing.margin,
    right: theme.spacing.margin,
    alignItems: 'center',
  },
});
