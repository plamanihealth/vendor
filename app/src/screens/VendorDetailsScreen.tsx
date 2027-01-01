import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import {
  type PopoverAnchorView,
  PopoverMenu,
  type PopoverMenuItem,
} from '../components/PopoverMenu';
import { AppButton } from '../components/ui/AppButton';
import { Avatar } from '../components/ui/Avatar';
import { InfoBanner } from '../components/ui/InfoBanner';
import { ServiceTagsSection } from '../components/ui/ServiceTagsSection';
import { AddVendorDialog } from '../components/vendor/AddVendorDialog';
import { CallNoteDialog } from '../components/vendor/CallNoteDialog';
import { CallTimelineItem } from '../components/vendor/CallTimelineItem';
import { ClearHistoryDialog } from '../components/vendor/ClearHistoryDialog';
import { DateSectionHeader } from '../components/vendor/DateSectionHeader';
import { useVendorController } from '../controllers/useVendorController';
import type { MainStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'VendorDetails'>;

export const VendorDetailsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { vendorId } = route.params;
  const {
    vendor,
    rawVendor,
    historyFilter,
    groupedLogs,
    hasMoreLogs,
    isLoadingOlderLogs,
    loadOlderLogs,
    isEditVendorVisible,
    isClearDialogVisible,
    noteDialogState,
    noteOptionsTarget,
    toastMessage,
    setHistoryFilter,
    openEditVendor,
    closeEditVendor,
    handleUpdateVendor,
    handleDeleteVendor,
    openAddNoteDialog,
    openNoteOptions,
    closeNoteOptions,
    handleChooseCopyNote,
    handleChooseMarkDone,
    handleChooseEditNote,
    handleChooseDeleteNote,
    closeNoteDialog,
    handleSaveNote,
    openClearHistoryDialog,
    closeClearHistoryDialog,
    handleClearCallLogsOnly,
    handleClearAllHistory,
    handleCall,
    handleWhatsApp,
    handleShare,
  } = useVendorController(vendorId);

  const moreButtonRef = useRef<PopoverAnchorView | null>(null);
  const [isVendorMenuOpen, setIsVendorMenuOpen] = useState(false);

  const openVendorMenu = useCallback(() => {
    setIsVendorMenuOpen(true);
  }, []);

  const closeVendorMenu = useCallback(() => {
    setIsVendorMenuOpen(false);
  }, []);

  const vendorMenuItems = useMemo<readonly PopoverMenuItem[]>(
    () => [
      {
        id: 'edit-contact',
        label: 'Edit Contact',
        onPress: openEditVendor,
      },
      {
        id: 'clear-history',
        label: 'Clear History',
        onPress: openClearHistoryDialog,
      },
      {
        id: 'delete-contact',
        label: 'Delete Contact',
        destructive: true,
        onPress: () => handleDeleteVendor(() => navigation.goBack()),
      },
    ],
    [handleDeleteVendor, navigation, openClearHistoryDialog, openEditVendor]
  );

  const noteMenuItems = useMemo<readonly PopoverMenuItem[]>(() => {
    const items: PopoverMenuItem[] = [
      {
        id: 'copy-note',
        label: 'Copy',
        onPress: handleChooseCopyNote,
      },
    ];

    if (
      noteOptionsTarget?.note.followUpAt &&
      noteOptionsTarget.note.followUpStatus === 'PENDING'
    ) {
      items.push({
        id: 'done-followup',
        label: 'Mark Follow-Up Done',
        onPress: () => {
          void handleChooseMarkDone();
        },
      });
    }

    items.push(
      {
        id: 'edit-note',
        label: 'Edit',
        onPress: handleChooseEditNote,
      },
      {
        id: 'delete-note',
        label: 'Delete',
        destructive: true,
        onPress: handleChooseDeleteNote,
      }
    );

    return items;
  }, [
    handleChooseCopyNote,
    handleChooseDeleteNote,
    handleChooseEditNote,
    handleChooseMarkDone,
    noteOptionsTarget,
  ]);

  if (!vendor) {
    return (
      <ScreenWrapper backgroundColor={theme.colors.surfaceCard}>
        <View style={styles.missingWrapper}>
          <Text style={styles.missingTitle}>Contact not found</Text>
          <AppButton label="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top', 'bottom']}>
      <View style={styles.topHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
        >
          <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
        </Pressable>

        <View collapsable={false} ref={moreButtonRef}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            onPress={openVendorMenu}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          >
            <MaterialIcons name="more-vert" size={24} color={theme.colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.timelineWrapper}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroSection}>
            <View style={styles.heroHeaderRow}>
              <Avatar
                name={vendor.name}
                imageUri={vendor.avatarUri}
                size="lg"
                tone="action"
              />
              <View style={styles.heroTextCol}>
                <Text style={styles.vendorName}>{vendor.name}</Text>
                {vendor.company ? <Text style={styles.companyName}>{vendor.company}</Text> : null}
                {vendor.memoryTag.trim() ? (
                  <Text style={styles.memoryTag}>{vendor.memoryTag.trim()}</Text>
                ) : null}
              </View>
            </View>

            <ServiceTagsSection services={vendor.services} />

            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <MaterialIcons name="call" size={16} color={theme.colors.actionBlue} />
                <Text style={styles.infoText}>{vendor.phone}</Text>
              </View>
              {vendor.location ? (
                <View style={styles.infoRow}>
                  <MaterialIcons name="location-on" size={16} color={theme.colors.actionBlue} />
                  <Text style={styles.infoText}>{vendor.location}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.actionRow}>
              <AppButton
                label="Call"
                variant="primary"
                height={44}
                borderRadius={theme.radii.full}
                style={styles.actionPill}
                onPress={() => void handleCall()}
                leftIcon={
                  <MaterialIcons name="call" size={18} color={theme.colors.onSecondary} />
                }
              />
              <AppButton
                label="WhatsApp"
                variant="outline"
                height={44}
                borderRadius={theme.radii.full}
                style={styles.actionPill}
                onPress={() => void handleWhatsApp()}
                leftIcon={
                  <MaterialIcons name="chat" size={18} color={theme.colors.textPrimary} />
                }
              />
              <AppButton
                label="Share"
                variant="outline"
                height={44}
                borderRadius={theme.radii.full}
                style={styles.actionPill}
                onPress={() => void handleShare()}
                leftIcon={
                  <MaterialIcons name="share" size={18} color={theme.colors.textPrimary} />
                }
              />
            </View>
          </View>

          <View style={styles.controlsBar}>
            <View style={styles.filterToggleGroup}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: historyFilter === 'all' }}
                onPress={() => setHistoryFilter('all')}
                style={[
                  styles.filterTogglePill,
                  historyFilter === 'all' && styles.filterTogglePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterToggleLabel,
                    historyFilter === 'all' && styles.filterToggleLabelActive,
                  ]}
                >
                  All
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: historyFilter === 'chat' }}
                onPress={() => setHistoryFilter('chat')}
                style={[
                  styles.filterTogglePill,
                  historyFilter === 'chat' && styles.filterTogglePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterToggleLabel,
                    historyFilter === 'chat' && styles.filterToggleLabelActive,
                  ]}
                >
                  Notes
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => openAddNoteDialog(null)}
              style={({ pressed }) => [styles.addNoteBtn, pressed && styles.addNoteBtnPressed]}
            >
              <MaterialIcons name="add" size={16} color={theme.colors.actionBlue} />
              <Text style={styles.addNoteText}>Add</Text>
            </Pressable>
          </View>

          <View style={styles.timelineSection}>
            {groupedLogs.length === 0 ? (
              <Text style={styles.emptyHistoryText}>
                {historyFilter === 'chat'
                  ? 'No notes recorded yet. Tap + Add to create one.'
                  : 'No calls or notes yet. Tap + Add to create a note.'}
              </Text>
            ) : (
              groupedLogs.map((group) => (
                <View key={group.dateGroup} style={styles.timelineGroup}>
                  <DateSectionHeader title={group.dateGroup} variant="pill" />
                  {group.entries.map((entry) => (
                    <CallTimelineItem
                      key={entry.id}
                      entry={entry}
                      onOpenAddNote={openAddNoteDialog}
                      onOpenNoteOptions={openNoteOptions}
                    />
                  ))}
                </View>
              ))
            )}

            {hasMoreLogs ? (
              <View style={styles.loadOlderWrap}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isLoadingOlderLogs}
                  onPress={loadOlderLogs}
                  style={({ pressed }) => [
                    styles.loadOlderBtn,
                    pressed && styles.loadOlderBtnPressed,
                  ]}
                >
                  {isLoadingOlderLogs ? (
                    <ActivityIndicator size="small" color={theme.colors.actionBlue} />
                  ) : (
                    <Text style={styles.loadOlderText}>Load older</Text>
                  )}
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {toastMessage ? (
          <View pointerEvents="none" style={styles.toastWrapper}>
            <InfoBanner iconName="check-circle" message={toastMessage} tone="toast" />
          </View>
        ) : null}
      </View>

      <AddVendorDialog
        visible={isEditVendorVisible}
        mode="edit"
        vendorId={vendor.id}
        initialValues={{
          name: rawVendor?.name ?? vendor.name,
          phone: rawVendor?.phone ?? vendor.phone,
          memoryTag: rawVendor?.memoryTag ?? '',
        }}
        onClose={closeEditVendor}
        onSave={handleUpdateVendor}
      />

      <CallNoteDialog
        visible={Boolean(noteDialogState?.visible)}
        mode={noteDialogState?.mode ?? 'create'}
        initialText={noteDialogState?.initialText ?? ''}
        initialFollowUpAt={noteDialogState?.initialFollowUpAt ?? null}
        onClose={closeNoteDialog}
        onSave={handleSaveNote}
      />

      <PopoverMenu
        visible={isVendorMenuOpen}
        anchorRef={moreButtonRef}
        items={vendorMenuItems}
        onClose={closeVendorMenu}
      />

      <PopoverMenu
        visible={Boolean(noteOptionsTarget)}
        anchorRect={noteOptionsTarget?.anchorRect}
        items={noteMenuItems}
        onClose={closeNoteOptions}
      />

      <ClearHistoryDialog
        visible={isClearDialogVisible}
        vendorName={vendor.name}
        onCancel={closeClearHistoryDialog}
        onDeleteCallLogsOnly={() => {
          void handleClearCallLogsOnly();
        }}
        onDeleteAll={() => {
          void handleClearAllHistory();
        }}
      />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  topHeader: {
    height: 56,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surfaceCard,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  timelineWrapper: {
    flex: 1,
    position: 'relative',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.margin,
  },
  heroSection: {
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.spaceLg,
    gap: theme.spacing.spaceMd,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceMd,
  },
  heroTextCol: {
    flex: 1,
    minWidth: 0,
  },
  vendorName: {
    ...theme.typography.headlineMd,
    fontWeight: '700',
    color: theme.colors.textTitle,
  },
  companyName: {
    ...theme.typography.bodyMd,
    fontWeight: '500',
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  memoryTag: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    marginTop: 4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.spaceSm,
  },
  infoCard: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.spaceMd,
    paddingVertical: theme.spacing.gutterSm,
    gap: theme.spacing.spaceSm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  infoText: {
    ...theme.typography.bodySm,
    fontWeight: '500',
    color: theme.colors.textInfo,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  actionPill: {
    flex: 1,
    paddingHorizontal: theme.spacing.spaceSm,
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.spaceSm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderVariant30,
    gap: theme.spacing.spaceSm,
  },
  filterToggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.full,
    padding: 3,
    gap: 2,
  },
  filterTogglePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  filterTogglePillActive: {
    backgroundColor: theme.colors.surfaceCard,
    ...theme.shadows.level1,
  },
  filterToggleLabel: {
    ...theme.typography.labelMd,
    color: theme.colors.textMuted,
  },
  filterToggleLabelActive: {
    color: theme.colors.actionBlue,
    fontWeight: '700',
  },
  addNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1.5,
    borderColor: theme.colors.actionBlue,
  },
  addNoteBtnPressed: {
    backgroundColor: theme.colors.primaryFixed,
  },
  addNoteText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '700',
  },
  timelineSection: {
    flexGrow: 1,
    backgroundColor: theme.colors.surfaceCard,
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.spaceXl,
    gap: theme.spacing.spaceMd,
  },
  timelineGroup: {
    gap: 2,
  },
  loadOlderWrap: {
    alignItems: 'center',
    paddingTop: theme.spacing.spaceSm,
  },
  loadOlderBtn: {
    minWidth: 140,
    height: 40,
    paddingHorizontal: theme.spacing.spaceMd,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadOlderBtnPressed: {
    opacity: 0.78,
  },
  loadOlderText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  emptyHistoryText: {
    ...theme.typography.bodyMd,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.spaceLg,
  },
  toastWrapper: {
    position: 'absolute',
    bottom: theme.spacing.spaceLg,
    left: theme.spacing.margin,
    right: theme.spacing.margin,
    alignItems: 'center',
  },
  missingWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.spaceMd,
    padding: theme.spacing.spaceLg,
  },
  missingTitle: {
    ...theme.typography.headlineSm,
    color: theme.colors.textPrimary,
  },
});
