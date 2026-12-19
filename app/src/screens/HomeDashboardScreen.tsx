import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { Avatar } from '../components/ui/Avatar';
import { CallerIdBanner } from '../components/ui/CallerIdBanner';
import { FilterChip } from '../components/ui/FilterChip';
import { InfoBanner } from '../components/ui/InfoBanner';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { SyncStatusPill } from '../components/ui/SyncStatusPill';
import { AddVendorDialog } from '../components/vendor/AddVendorDialog';
import { DateSectionHeader } from '../components/vendor/DateSectionHeader';
import { FollowUpRowCard } from '../components/vendor/FollowUpRowCard';
import { VendorRowCard } from '../components/vendor/VendorRowCard';
import { type HomeListRow, useHomeController } from '../controllers/useHomeController';
import type { Vendor } from '../models/Vendor';
import type { MainStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';

type Props = NativeStackScreenProps<MainStackParamList, 'HomeDashboard'>;

export const HomeDashboardScreen: React.FC<Props> = ({ navigation }) => {
  const {
    userFullName,
    userAvatarUrl,
    activeTab,
    followUpSegment,
    searchQuery,
    activeFilter,
    missedCount,
    hasAnyCallLogs,
    recentsRows,
    contactsRows,
    followUpRows,
    calendarSyncedNoteIds,
    activeFollowUpCount,
    pastFollowUpCount,
    isSelectionMode,
    selectedVendorIds,
    allFilteredContactsSelected,
    isAddVendorVisible,
    isSyncing,
    pendingSyncCount,
    isRefreshing,
    callerIdStatus,
    toastMessage,
    setActiveTab,
    setFollowUpSegment,
    setSearchQuery,
    clearSearch,
    setActiveFilter,
    loadMoreRecents,
    handleRefresh,
    handleAllowCallerId,
    handleClearAllCallLogs,
    handleMarkFollowUpDone,
    handleToggleFollowUpCalendar,
    handleClearPastFollowUps,
    handleCallFollowUp,
    enterSelectionMode,
    toggleVendorSelection,
    toggleSelectAllContacts,
    exitSelectionMode,
    handleDeleteSelectedVendors,
    openAddVendor,
    closeAddVendor,
    handleCallVendor,
    handleAddVendor,
  } = useHomeController();

  const handlePressVendor = useCallback(
    (vendor: Vendor) => {
      if (activeTab === 'contacts' && isSelectionMode) {
        toggleVendorSelection(vendor.id);
        return;
      }
      navigation.navigate('VendorDetails', { vendorId: vendor.id });
    },
    [activeTab, isSelectionMode, navigation, toggleVendorSelection]
  );

  const handlePressFollowUpContact = useCallback(
    (vendorId: string) => {
      navigation.navigate('VendorDetails', { vendorId });
    },
    [navigation]
  );

  const handleLongPressContact = useCallback(
    (vendor: Vendor) => {
      if (activeTab !== 'contacts') {
        return;
      }
      if (isSelectionMode) {
        toggleVendorSelection(vendor.id);
        return;
      }
      enterSelectionMode(vendor.id);
    },
    [activeTab, enterSelectionMode, isSelectionMode, toggleVendorSelection]
  );

  const handleOpenProfile = useCallback(() => {
    navigation.navigate('ProfileSettings');
  }, [navigation]);

  const selectedIdSet = React.useMemo(
    () => new Set(selectedVendorIds),
    [selectedVendorIds]
  );

  const calendarSyncedIdSet = React.useMemo(
    () => new Set(calendarSyncedNoteIds),
    [calendarSyncedNoteIds]
  );

  const renderItem = useCallback<ListRenderItem<HomeListRow>>(
    ({ item }) => {
      if (item.type === 'header') {
        return (
          <DateSectionHeader
            title={item.title}
            variant="list"
            compact={activeTab === 'followUps'}
          />
        );
      }

      if (item.type === 'recent') {
        return (
          <VendorRowCard
            vendor={item.vendor}
            variant="recents"
            callLog={item.callLog}
            onPress={handlePressVendor}
            onCallPress={handleCallVendor}
          />
        );
      }

      if (item.type === 'followUp') {
        return (
          <FollowUpRowCard
            item={item.followUp}
            variant={followUpSegment}
            sectionIso={item.sectionIso}
            isCalendarSynced={calendarSyncedIdSet.has(item.followUp.noteId)}
            onPressContact={handlePressFollowUpContact}
            onPressCall={(followUp) => {
              void handleCallFollowUp(followUp);
            }}
            onPressDone={
              followUpSegment === 'active'
                ? (noteId) => {
                    void handleMarkFollowUpDone(noteId);
                  }
                : undefined
            }
            onPressToggleCalendar={
              followUpSegment === 'active'
                ? (followUp) => {
                    void handleToggleFollowUpCalendar(followUp);
                  }
                : undefined
            }
          />
        );
      }

      return (
        <VendorRowCard
          vendor={item.vendor}
          variant="contacts"
          isSelectionMode={isSelectionMode}
          isSelected={selectedIdSet.has(item.vendor.id)}
          onPress={handlePressVendor}
          onLongPress={handleLongPressContact}
          onCallPress={handleCallVendor}
        />
      );
    },
    [
      activeTab,
      calendarSyncedIdSet,
      followUpSegment,
      handleCallFollowUp,
      handleCallVendor,
      handleLongPressContact,
      handleMarkFollowUpDone,
      handlePressFollowUpContact,
      handlePressVendor,
      handleToggleFollowUpCalendar,
      isSelectionMode,
      selectedIdSet,
    ]
  );

  const getItemType = useCallback((item: HomeListRow) => item.type, []);
  const keyExtractor = useCallback((item: HomeListRow) => item.id, []);

  const activeRows =
    activeTab === 'recents'
      ? recentsRows
      : activeTab === 'contacts'
        ? contactsRows
        : followUpRows;
  const showContextualBar = activeTab === 'contacts' && isSelectionMode;

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top', 'bottom']}>
      {showContextualBar ? (
        <View style={styles.selectionHeader}>
          <View style={styles.selectionLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exit selection mode"
              onPress={exitSelectionMode}
              style={({ pressed }) => [styles.headerIconBtn, pressed && styles.headerIconPressed]}
            >
              <MaterialIcons name="close" size={22} color={theme.colors.textPrimary} />
            </Pressable>
            <Text style={styles.selectionCountText}>
              {selectedVendorIds.length} selected
            </Text>
          </View>

          <View style={styles.selectionActions}>
            <Pressable
              accessibilityRole="button"
              onPress={toggleSelectAllContacts}
              style={({ pressed }) => [styles.selectAllBtn, pressed && styles.headerIconPressed]}
            >
              <Text style={styles.selectAllText}>
                {allFilteredContactsSelected ? 'Deselect' : 'Select All'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete selected contacts"
              disabled={selectedVendorIds.length === 0}
              onPress={handleDeleteSelectedVendors}
              style={({ pressed }) => [
                styles.headerIconBtn,
                pressed && styles.headerIconPressed,
                selectedVendorIds.length === 0 && styles.disabledBtn,
              ]}
            >
              <MaterialIcons
                name="delete-outline"
                size={22}
                color={
                  selectedVendorIds.length === 0
                    ? theme.colors.textOutline
                    : theme.colors.danger
                }
              />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <PlamaniLogo size={32} />
            <Text style={styles.brandTitle}>Plamani</Text>
          </View>
          <View style={styles.headerRight}>
            <SyncStatusPill
              isSyncing={isSyncing}
              pendingCount={pendingSyncCount}
              onPress={() => {
                void handleRefresh();
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="User profile"
              onPress={handleOpenProfile}
              style={({ pressed }) => [styles.profileButton, pressed && styles.profileButtonPressed]}
            >
              <Avatar
                name={userFullName}
                imageUri={userAvatarUrl}
                size="sm"
                tone="neutral"
              />
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.searchSection}>
        {activeTab !== 'followUps' ? (
          <View style={styles.searchBox}>
            <MaterialIcons
              name="search"
              size={20}
              color={theme.colors.textSecondary}
              style={styles.searchIcon}
            />
            <TextInput
              placeholder="Search name, tag, or phone..."
              placeholderTextColor={theme.colors.textSecondary}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={clearSearch}
                style={styles.clearButton}
              >
                <MaterialIcons name="close" size={16} color={theme.colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeTab === 'recents' ? (
          <View style={styles.filterBar}>
            <View style={styles.filterChipsGroup}>
              <FilterChip
                label="All"
                selected={activeFilter === 'All'}
                onPress={() => setActiveFilter('All')}
              />
              <FilterChip
                label="Missed"
                selected={activeFilter === 'Missed'}
                badgeCount={missedCount}
                onPress={() => setActiveFilter('Missed')}
              />
            </View>

            {hasAnyCallLogs ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleClearAllCallLogs}
                style={({ pressed }) => [styles.clearAllBtn, pressed && styles.clearAllPressed]}
              >
                <Text style={styles.clearAllText}>Clear All</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeTab === 'followUps' ? (
          <View style={styles.filterBar}>
            <View style={styles.filterChipsGroup}>
              <FilterChip
                label="Active"
                selected={followUpSegment === 'active'}
                badgeCount={activeFollowUpCount}
                onPress={() => setFollowUpSegment('active')}
              />
              <FilterChip
                label="Past"
                selected={followUpSegment === 'past'}
                onPress={() => setFollowUpSegment('past')}
              />
            </View>

            {followUpSegment === 'past' && pastFollowUpCount > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleClearPastFollowUps}
                style={({ pressed }) => [styles.clearAllBtn, pressed && styles.clearAllPressed]}
              >
                <Text style={styles.clearAllText}>Clear All</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeTab !== 'followUps' ? (
          <CallerIdBanner
            status={callerIdStatus}
            onAllowCallerId={() => {
              void handleAllowCallerId();
            }}
          />
        ) : null}
      </View>

      <View
        style={[
          styles.listContainer,
          activeTab === 'followUps' && styles.listContainerFollowUps,
        ]}
      >
        <FlashList
          data={activeRows}
          extraData={{
            isSelectionMode,
            selectedVendorIds,
            followUpSegment,
            calendarSyncedNoteIds,
          }}
          renderItem={renderItem}
          getItemType={getItemType}
          keyExtractor={keyExtractor}
          refreshing={isRefreshing}
          onRefresh={() => {
            void handleRefresh();
          }}
          onEndReached={activeTab === 'recents' ? loadMoreRecents : undefined}
          onEndReachedThreshold={0.4}
          contentContainerStyle={[
            styles.listContent,
            activeTab === 'followUps' && styles.listContentFollowUps,
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons
                  name={
                    activeTab === 'recents'
                      ? 'history'
                      : activeTab === 'followUps'
                        ? 'event-available'
                        : 'person-search'
                  }
                  size={28}
                  color={theme.colors.textSecondary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'recents' && !hasAnyCallLogs
                  ? 'No recent calls'
                  : activeTab === 'followUps'
                    ? followUpSegment === 'active'
                      ? 'No active follow-ups'
                      : 'No past follow-ups'
                    : 'No matching contacts'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === 'recents' && !hasAnyCallLogs
                  ? 'Calls with your saved contacts will appear here.'
                  : activeTab === 'followUps'
                    ? followUpSegment === 'active'
                      ? 'Add a follow-up date on any contact note to track it here.'
                      : 'Completed follow-ups will appear here.'
                    : 'Try searching by name or memory tag.'}
              </Text>
            </View>
          }
        />

        {toastMessage ? (
          <View pointerEvents="none" style={styles.toastWrapper}>
            <InfoBanner iconName="call" message={toastMessage} tone="toast" />
          </View>
        ) : null}

        {activeTab === 'contacts' && !isSelectionMode ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add new contact"
            onPress={openAddVendor}
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          >
            <MaterialIcons name="add" size={28} color={theme.colors.onSecondary} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.bottomTabBar}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'recents' }}
          onPress={() => setActiveTab('recents')}
          style={styles.tabItem}
        >
          <MaterialIcons
            name="history"
            size={24}
            color={
              activeTab === 'recents'
                ? theme.colors.royalBlue
                : theme.colors.tabInactive
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'recents' ? styles.tabLabelActive : styles.tabLabelInactive,
            ]}
          >
            Recents
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'contacts' }}
          onPress={() => setActiveTab('contacts')}
          style={styles.tabItem}
        >
          <MaterialIcons
            name="contacts"
            size={24}
            color={
              activeTab === 'contacts'
                ? theme.colors.royalBlue
                : theme.colors.tabInactive
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'contacts' ? styles.tabLabelActive : styles.tabLabelInactive,
            ]}
          >
            Contacts
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'followUps' }}
          onPress={() => setActiveTab('followUps')}
          style={styles.tabItem}
        >
          <View style={styles.tabIconWrap}>
            <MaterialIcons
              name="event-note"
              size={24}
              color={
                activeTab === 'followUps'
                  ? theme.colors.royalBlue
                  : theme.colors.tabInactive
              }
            />
            {activeFollowUpCount > 0 ? (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>
                  {activeFollowUpCount > 99 ? '99+' : activeFollowUpCount}
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'followUps' ? styles.tabLabelActive : styles.tabLabelInactive,
            ]}
          >
            Follow-Ups
          </Text>
        </Pressable>
      </View>

      <AddVendorDialog
        visible={isAddVendorVisible}
        mode="create"
        onClose={closeAddVendor}
        onSave={handleAddVendor}
      />
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 64,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceSubtle,
  },
  selectionHeader: {
    height: 64,
    paddingHorizontal: theme.spacing.margin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.actionBlueTint,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  selectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  selectionCountText: {
    ...theme.typography.headlineSm,
    color: theme.colors.textPrimary,
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  selectAllBtn: {
    paddingHorizontal: theme.spacing.gutterSm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  selectAllText: {
    ...theme.typography.labelLg,
    color: theme.colors.royalBlue,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconPressed: {
    backgroundColor: theme.colors.surfaceCard,
  },
  disabledBtn: {
    opacity: 0.45,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  brandTitle: {
    ...theme.typography.headlineLg,
    color: theme.colors.textPrimary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  profileButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  profileButtonPressed: {
    opacity: 0.75,
  },
  searchSection: {
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceSm,
    paddingBottom: theme.spacing.gutterSm,
    gap: theme.spacing.gutterSm,
    backgroundColor: theme.colors.surfaceCard,
  },
  searchBox: {
    height: 44,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    paddingHorizontal: theme.spacing.spaceMd,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchIcon: {
    marginRight: theme.spacing.gutterSm,
  },
  searchInput: {
    flex: 1,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
  },
  clearButton: {
    width: 24,
    height: 24,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: theme.spacing.spaceSm,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  filterChipsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  clearAllBtn: {
    paddingHorizontal: theme.spacing.spaceSm,
    paddingVertical: 6,
    borderRadius: theme.radii.full,
  },
  clearAllPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  clearAllText: {
    ...theme.typography.labelMd,
    color: theme.colors.textMuted,
  },
  listContainer: {
    flex: 1,
    position: 'relative',
  },
  listContainerFollowUps: {
    backgroundColor: theme.colors.surface,
  },
  listContent: {
    paddingHorizontal: theme.spacing.margin,
    paddingBottom: 96,
  },
  listContentFollowUps: {
    paddingTop: theme.spacing.spaceXs,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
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
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.level2,
  },
  fabPressed: {
    backgroundColor: theme.colors.actionBluePressed,
    transform: [{ scale: 0.94 }],
  },
  bottomTabBar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: theme.spacing.spaceMd,
    backgroundColor: theme.colors.surfaceCard,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    color: theme.colors.onSecondary,
  },
  tabLabel: {
    ...theme.typography.labelMd,
  },
  tabLabelActive: {
    color: theme.colors.royalBlue,
    fontWeight: '600',
  },
  tabLabelInactive: {
    color: theme.colors.tabInactive,
  },
});
