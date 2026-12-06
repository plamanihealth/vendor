import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import {
  type PopoverAnchorView,
  PopoverMenu,
  type PopoverMenuItem,
} from '../components/PopoverMenu';
import { AppButton } from '../components/ui/AppButton';
import { Avatar } from '../components/ui/Avatar';
import { InfoBanner } from '../components/ui/InfoBanner';
import { ServiceChip } from '../components/ui/ServiceChip';
import { AddVendorDialog } from '../components/vendor/AddVendorDialog';
import { CallNoteDialog } from '../components/vendor/CallNoteDialog';
import { CallTimelineItem } from '../components/vendor/CallTimelineItem';
import { DateSectionHeader } from '../components/vendor/DateSectionHeader';
import { LogCallDialog } from '../components/vendor/LogCallDialog';
import { useVendorController } from '../controllers/useVendorController';
import type { MainStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';
import { formatGstinDisplay } from '../utils/formatters';

type Props = NativeStackScreenProps<MainStackParamList, 'VendorDetails'>;

export const VendorDetailsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { vendorId } = route.params;
  const {
    vendor,
    activeTab,
    groupedLogs,
    hasCallLogs,
    isEditVendorVisible,
    isLogCallVisible,
    noteDialogState,
    noteOptionsTarget,
    toastMessage,
    setActiveTab,
    openEditVendor,
    closeEditVendor,
    openLogCallDialog,
    closeLogCallDialog,
    handleSaveLoggedCall,
    handleUpdateVendor,
    handleDeleteVendor,
    openAddNoteDialog,
    openNoteOptions,
    closeNoteOptions,
    handleChooseCopyNote,
    handleChooseEditNote,
    handleChooseDeleteNote,
    closeNoteDialog,
    handleSaveNote,
    handleClearHistory,
    handleCall,
    handleWhatsApp,
    handleShare,
    handleOpenMaps,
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
        id: 'edit-vendor',
        label: 'Edit Vendor',
        onPress: openEditVendor,
      },
      {
        id: 'share-contact',
        label: 'Share Contact',
        onPress: () => {
          void handleShare();
        },
      },
      {
        id: 'delete-vendor',
        label: 'Delete Vendor',
        destructive: true,
        onPress: () => handleDeleteVendor(() => navigation.goBack()),
      },
    ],
    [handleDeleteVendor, handleShare, navigation, openEditVendor]
  );

  const noteMenuItems = useMemo<readonly PopoverMenuItem[]>(
    () => [
      {
        id: 'copy-note',
        label: 'Copy',
        onPress: handleChooseCopyNote,
      },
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
      },
    ],
    [handleChooseCopyNote, handleChooseDeleteNote, handleChooseEditNote]
  );

  if (!vendor) {
    return (
      <ScreenWrapper backgroundColor={theme.colors.surfaceCard}>
        <View style={styles.missingWrapper}>
          <Text style={styles.missingTitle}>Vendor not found</Text>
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroSection}>
          <View style={styles.heroHeaderRow}>
            <Avatar name={vendor.name} size="lg" tone="action" />
            <View style={styles.heroTextCol}>
              <Text style={styles.vendorName}>{vendor.name}</Text>
              {vendor.company ? <Text style={styles.companyName}>{vendor.company}</Text> : null}
              <Text style={styles.memoryTag}>{vendor.memoryTag}</Text>
            </View>
          </View>

          {vendor.services.length > 0 ? (
            <View style={styles.chipsRow}>
              {vendor.services.map((service) => (
                <ServiceChip key={service} label={service} showLeadingIcon />
              ))}
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <MaterialIcons name="call" size={16} color={theme.colors.textInfo} />
              <Text style={styles.infoText}>{vendor.phone}</Text>
            </View>
            <View style={styles.infoRow}>
              <MaterialIcons name="badge" size={16} color={theme.colors.textInfo} />
              <Text style={styles.infoText}>{formatGstinDisplay(vendor.gstin)}</Text>
            </View>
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

        <View style={styles.tabsRow}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'history' }}
            onPress={() => setActiveTab('history')}
            style={styles.tabButton}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'history' && styles.tabLabelActive,
              ]}
            >
              History
            </Text>
            <View
              style={[
                styles.tabIndicator,
                activeTab === 'history' && styles.tabIndicatorActive,
              ]}
            />
          </Pressable>

          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'about' }}
            onPress={() => setActiveTab('about')}
            style={styles.tabButton}
          >
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'about' && styles.tabLabelActive,
              ]}
            >
              About
            </Text>
            <View
              style={[
                styles.tabIndicator,
                activeTab === 'about' && styles.tabIndicatorActive,
              ]}
            />
          </Pressable>
        </View>

        {activeTab === 'history' ? (
          <View style={styles.timelineSection}>
            <View style={styles.historySubHeader}>
              <Pressable
                accessibilityRole="button"
                onPress={openLogCallDialog}
                style={({ pressed }) => [styles.logCallBtn, pressed && styles.logCallBtnPressed]}
              >
                <MaterialIcons name="add-call" size={16} color={theme.colors.actionBlue} />
                <Text style={styles.logCallText}>Log Call</Text>
              </Pressable>

              {hasCallLogs ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleClearHistory}
                  style={({ pressed }) => [styles.clearAllBtn, pressed && styles.clearAllPressed]}
                >
                  <Text style={styles.clearAllText}>Clear All</Text>
                </Pressable>
              ) : null}
            </View>

            {groupedLogs.length === 0 ? (
              <Text style={styles.emptyHistoryText}>
                No call history recorded yet.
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
          </View>
        ) : (
          <View style={styles.aboutSection}>
            <View style={styles.aboutCard}>
              {vendor.company ? (
                <View style={styles.aboutRow}>
                  <Text style={styles.aboutLabel}>Company</Text>
                  <Text style={styles.aboutValue}>{vendor.company}</Text>
                </View>
              ) : null}
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>Phone</Text>
                <Text style={[styles.aboutValue, styles.aboutLink]}>{vendor.phone}</Text>
              </View>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>GSTIN</Text>
                <Text style={styles.aboutValue}>{vendor.gstin ?? 'Not provided'}</Text>
              </View>
            </View>

            {vendor.location ? (
              <Pressable
                onPress={() => void handleOpenMaps()}
                style={({ pressed }) => [styles.locationCard, pressed && styles.locationPressed]}
              >
                <View style={styles.locationIconRow}>
                  <MaterialIcons
                    name="location-on"
                    size={20}
                    color={theme.colors.actionBlue}
                  />
                  <Text style={styles.locationText}>{vendor.location}</Text>
                </View>
                <Text style={styles.openMapsText}>Open Maps</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>

      {toastMessage ? (
        <View pointerEvents="none" style={styles.toastWrapper}>
          <InfoBanner iconName="check-circle" message={toastMessage} tone="toast" />
        </View>
      ) : null}

      <AddVendorDialog
        visible={isEditVendorVisible}
        mode="edit"
        initialValues={{
          name: vendor.name,
          phone: vendor.phone,
          memoryTag: vendor.memoryTag,
        }}
        onClose={closeEditVendor}
        onSave={handleUpdateVendor}
      />

      <CallNoteDialog
        visible={Boolean(noteDialogState?.visible)}
        mode={noteDialogState?.mode ?? 'create'}
        initialText={noteDialogState?.initialText ?? ''}
        onClose={closeNoteDialog}
        onSave={handleSaveNote}
      />

      <LogCallDialog
        visible={isLogCallVisible}
        vendorName={vendor.name}
        onClose={closeLogCallDialog}
        onSave={(result) => {
          void handleSaveLoggedCall(result);
        }}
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
  tabsRow: {
    flexDirection: 'row',
    gap: theme.spacing.spaceLg,
    marginBottom: 0,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderVariant30,
  },
  historySubHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: -4,
  },
  logCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  logCallBtnPressed: {
    backgroundColor: theme.colors.primaryFixed,
  },
  logCallText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
  },
  clearAllBtn: {
    paddingHorizontal: theme.spacing.spaceSm,
    paddingVertical: 4,
    borderRadius: theme.radii.full,
  },
  clearAllPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  clearAllText: {
    ...theme.typography.labelMd,
    color: theme.colors.textMuted,
  },
  tabButton: {
    paddingVertical: 10,
    alignItems: 'center',
    gap: 8,
  },
  tabLabel: {
    ...theme.typography.labelLg,
    color: theme.colors.textSecondary,
  },
  tabLabelActive: {
    color: theme.colors.actionBlue,
  },
  tabIndicator: {
    height: 2,
    width: '100%',
    minWidth: 52,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.transparent,
  },
  tabIndicatorActive: {
    backgroundColor: theme.colors.actionBlue,
  },
  timelineSection: {
    flexGrow: 1,
    backgroundColor: theme.colors.surfaceTimeline,
    marginHorizontal: -theme.spacing.margin,
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceXl,
    gap: theme.spacing.spaceMd,
  },
  timelineGroup: {
    gap: 8,
  },
  emptyHistoryText: {
    ...theme.typography.bodyMd,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.spaceLg,
  },
  aboutSection: {
    paddingTop: theme.spacing.spaceMd,
    paddingBottom: theme.spacing.spaceXl,
    gap: theme.spacing.spaceMd,
  },
  aboutCard: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    padding: theme.spacing.spaceMd,
    gap: theme.spacing.spaceMd,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  aboutLabel: {
    ...theme.typography.labelMd,
    color: theme.colors.textSecondary,
  },
  aboutValue: {
    ...theme.typography.bodyMd,
    fontWeight: '500',
    color: theme.colors.textPrimary,
    flexShrink: 1,
    textAlign: 'right',
  },
  aboutLink: {
    color: theme.colors.secondary,
  },
  termsPill: {
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  termsText: {
    ...theme.typography.labelSm,
    color: theme.colors.textSecondary,
  },
  locationCard: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.md,
    padding: theme.spacing.spaceMd,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  locationPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  locationIconRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  locationText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    flexShrink: 1,
  },
  openMapsText: {
    ...theme.typography.labelSm,
    color: theme.colors.secondary,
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
