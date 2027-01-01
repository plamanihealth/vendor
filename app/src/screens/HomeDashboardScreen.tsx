import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  FlashList,
  type FlashListRef,
  type ListRenderItem,
} from '@shopify/flash-list';
import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ScreenWrapper } from '../components/layout/ScreenWrapper';
import { Avatar } from '../components/ui/Avatar';
import { CallerIdBanner } from '../components/ui/CallerIdBanner';
import { FilterChip } from '../components/ui/FilterChip';
import { InfoBanner } from '../components/ui/InfoBanner';
import { PlamaniLogo } from '../components/ui/PlamaniLogo';
import { SyncStatusPill } from '../components/ui/SyncStatusPill';
import { AddVendorDialog } from '../components/vendor/AddVendorDialog';
import { CallNoteDialog } from '../components/vendor/CallNoteDialog';
import { DateSectionHeader } from '../components/vendor/DateSectionHeader';
import { FollowUpRowCard } from '../components/vendor/FollowUpRowCard';
import { VendorRowCard } from '../components/vendor/VendorRowCard';
import { type HomeListRow, useHomeController } from '../controllers/useHomeController';
import type { MyContact } from '../models/Vendor';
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
    activeFollowUpCount,
    pastFollowUpCount,
    isSelectionMode,
    selectedContactIds,
    allFilteredContactsSelected,
    isFollowUpSelectionMode,
    selectedFollowUpIds,
    allVisibleFollowUpsSelected,
    isAddContactVisible,
    followUpDialogState,
    isSyncing,
    pendingSyncCount,
    initialSyncMessage,
    isRefreshing,
    callerIdStatus,
    toastMessage,
    scrollResetToken,
    setActiveTab,
    setFollowUpSegment,
    setSearchQuery,
    clearSearch,
    setActiveFilter,
    loadMoreRecents,
    loadMoreContacts,
    loadMoreFollowUps,
    handleRefresh,
    handleAllowCallerId,
    handleClearAllCallLogs,
    handleMarkFollowUpDone,
    handleClearPastFollowUps,
    handleCallFollowUp,
    openAddStandaloneFollowUp,
    openEditFollowUp,
    closeFollowUpDialog,
    handleSaveFollowUpNote,
    enterSelectionMode,
    toggleContactSelection,
    toggleSelectAllContacts,
    exitSelectionMode,
    handleDeleteSelectedContacts,
    enterFollowUpSelectionMode,
    toggleFollowUpSelection,
    toggleSelectAllFollowUps,
    exitFollowUpSelectionMode,
    handleBatchMarkFollowUpsDone,
    handleBatchDeleteFollowUps,
    openAddContact,
    closeAddContact,
    handleCallContact,
    handleAddContact,
  } = useHomeController();

  const handlePressContact = useCallback(
    (contact: MyContact) => {
      if (activeTab === 'contacts' && isSelectionMode) {
        toggleContactSelection(contact.id);
        return;
      }
      navigation.navigate('VendorDetails', { vendorId: contact.id });
    },
    [activeTab, isSelectionMode, navigation, toggleContactSelection]
  );

  const handlePressFollowUpContact = useCallback(
    (contactId: string) => {
      navigation.navigate('VendorDetails', { vendorId: contactId });
    },
    [navigation]
  );

  const handleLongPressContact = useCallback(
    (contact: MyContact) => {
      if (activeTab !== 'contacts') {
        return;
      }
      if (isSelectionMode) {
        toggleContactSelection(contact.id);
        return;
      }
      enterSelectionMode(contact.id);
    },
    [activeTab, enterSelectionMode, isSelectionMode, toggleContactSelection]
  );

  const handleOpenProfile = useCallback(() => {
    navigation.navigate('ProfileSettings');
  }, [navigation]);

  const selectedIdSet = React.useMemo(
    () => new Set(selectedContactIds),
    [selectedContactIds]
  );

  const selectedFollowUpIdSet = React.useMemo(
    () => new Set(selectedFollowUpIds),
    [selectedFollowUpIds]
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
            contact={item.contact}
            variant="recents"
            callLog={item.callLog}
            onPress={handlePressContact}
            onCallPress={handleCallContact}
          />
        );
      }

      if (item.type === 'followUp') {
        return (
          <FollowUpRowCard
            item={item.followUp}
            variant={followUpSegment}
            sectionIso={item.sectionIso}
            isSelectionMode={isFollowUpSelectionMode}
            isSelected={selectedFollowUpIdSet.has(item.followUp.noteId)}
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
            onPressEdit={
              followUpSegment === 'active'
                ? (followUp) => {
                    openEditFollowUp(followUp);
                  }
                : undefined
            }
            onLongPress={enterFollowUpSelectionMode}
            onToggleSelect={toggleFollowUpSelection}
          />
        );
      }

      return (
        <VendorRowCard
          contact={item.contact}
          variant="contacts"
          isSelectionMode={isSelectionMode}
          isSelected={selectedIdSet.has(item.contact.id)}
          onPress={handlePressContact}
          onLongPress={handleLongPressContact}
          onCallPress={handleCallContact}
        />
      );
    },
    [
      activeTab,
      enterFollowUpSelectionMode,
      followUpSegment,
      handleCallContact,
      handleCallFollowUp,
      handleLongPressContact,
      handleMarkFollowUpDone,
      handlePressContact,
      handlePressFollowUpContact,
      isFollowUpSelectionMode,
      isSelectionMode,
      openEditFollowUp,
      selectedFollowUpIdSet,
      selectedIdSet,
      toggleFollowUpSelection,
    ]
  );

  const getItemType = useCallback((item: HomeListRow) => item.type, []);
  const keyExtractor = useCallback((item: HomeListRow) => item.id, []);

  const flashListRef = useRef<FlashListRef<HomeListRow>>(null);

  useEffect(() => {
    flashListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeTab, scrollResetToken]);

  const activeRows =
    activeTab === 'recents'
      ? recentsRows
      : activeTab === 'contacts'
        ? contactsRows
        : followUpRows;
  const showContextualBar = activeTab === 'contacts' && isSelectionMode;
  const showAddFab =
    (activeTab === 'contacts' && !isSelectionMode) ||
    (activeTab === 'followUps' && !isFollowUpSelectionMode);

  return (
    <ScreenWrapper backgroundColor={theme.colors.surfaceCard} edges={['top', 'bottom']}>
      {showContextualBar ? (
        <View collapsable={false} style={styles.selectionHeader}>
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
              {selectedContactIds.length} selected
            </Text>
          </View>

          <View style={styles.selectionActions}>
            <Pressable
              accessibilityRole="button"
              onPress={toggleSelectAllContacts}
              style={({ pressed }) => [styles.selectAllBtn, pressed && styles.headerIconPressed]}
            >
              <Text style={styles.selectAllText}>
                {allFilteredContactsSelected ? 'Unselect All' : 'Select All'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete selected contacts"
              disabled={selectedContactIds.length === 0}
              onPress={handleDeleteSelectedContacts}
              style={({ pressed }) => [
                styles.headerIconBtn,
                selectedContactIds.length === 0 && styles.disabledBtn,
                pressed && styles.headerIconPressed,
              ]}
            >
              <MaterialIcons name="delete-outline" size={22} color={theme.colors.danger} />
            </Pressable>
          </View>
        </View>
      ) : (
        <View collapsable={false} style={styles.header}>
          <View style={styles.brandRow}>
            <PlamaniLogo size={32} />
            <Text style={styles.brandTitle}>Plamani</Text>
          </View>

          <View style={styles.headerRight}>
            <SyncStatusPill isSyncing={isSyncing} pendingCount={pendingSyncCount} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open profile and settings"
              onPress={handleOpenProfile}
              style={({ pressed }) => [
                styles.profileButton,
                pressed && styles.profileButtonPressed,
              ]}
            >
              <Avatar
                name={userFullName}
                imageUri={userAvatarUrl}
                size="sm"
                tone="secondary"
              />
            </Pressable>
          </View>
        </View>
      )}

      <View collapsable={false} style={styles.searchSection}>
        {activeTab !== 'followUps' ? (
          <View style={styles.searchBox}>
            <MaterialIcons
              name="search"
              size={20}
              color={theme.colors.textOutline}
              style={styles.searchIcon}
            />
            <TextInput
              placeholder="Search contacts or tags"
              placeholderTextColor={theme.colors.textOutline}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              autoCorrect={false}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={clearSearch}
                style={styles.clearButton}
              >
                <MaterialIcons name="close" size={14} color={theme.colors.textSecondary} />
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
          isFollowUpSelectionMode ? (
            <View style={styles.followUpSelectionBar}>
              <View style={styles.followUpSelectionLeft}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Exit follow-up selection"
                  onPress={exitFollowUpSelectionMode}
                  style={({ pressed }) => [
                    styles.followUpCloseBtn,
                    pressed && styles.clearAllPressed,
                  ]}
                >
                  <MaterialIcons
                    name="close"
                    size={20}
                    color={theme.colors.textPrimary}
                  />
                </Pressable>
                <Text numberOfLines={1} style={styles.followUpSelectionCount}>
                  {selectedFollowUpIds.length} selected
                </Text>
              </View>

              <View style={styles.followUpSelectionActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={toggleSelectAllFollowUps}
                  style={({ pressed }) => [
                    styles.followUpCompactBtn,
                    pressed && styles.clearAllPressed,
                  ]}
                >
                  <Text numberOfLines={1} style={styles.followUpAllBtnText}>
                    {allVisibleFollowUpsSelected ? 'None' : 'All'}
                  </Text>
                </Pressable>

                {followUpSegment === 'active' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Mark selected follow-ups done"
                    disabled={selectedFollowUpIds.length === 0}
                    onPress={handleBatchMarkFollowUpsDone}
                    style={({ pressed }) => [
                      styles.followUpDonePill,
                      selectedFollowUpIds.length === 0 && styles.disabledBtn,
                      pressed && styles.followUpDonePillPressed,
                    ]}
                  >
                    <MaterialIcons
                      name="check"
                      size={14}
                      color={theme.colors.onSecondary}
                    />
                    <Text numberOfLines={1} style={styles.followUpDonePillText}>
                      Done
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected follow-ups"
                  disabled={selectedFollowUpIds.length === 0}
                  onPress={handleBatchDeleteFollowUps}
                  style={({ pressed }) => [
                    styles.followUpDeletePill,
                    selectedFollowUpIds.length === 0 && styles.disabledBtn,
                    pressed && styles.followUpDeletePillPressed,
                  ]}
                >
                  <MaterialIcons
                    name="delete-outline"
                    size={15}
                    color={theme.colors.dangerCritical}
                  />
                  <Text numberOfLines={1} style={styles.followUpDeletePillText}>
                    Delete
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.followUpFilterGroup}>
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
                    style={({ pressed }) => [
                      styles.clearAllBtn,
                      pressed && styles.clearAllPressed,
                    ]}
                  >
                    <Text style={styles.clearAllText}>Clear All</Text>
                  </Pressable>
                ) : null}
              </View>

              {followUpSegment === 'past' && pastFollowUpCount >= 2 ? (
                <Text style={styles.longPressHint}>Long press to select</Text>
              ) : null}
            </View>
          )
        ) : null}

        {activeTab !== 'followUps' ? (
          <CallerIdBanner
            status={callerIdStatus}
            onAllowCallerId={() => {
              void handleAllowCallerId();
            }}
          />
        ) : null}

        {initialSyncMessage ? (
          <View style={styles.initialSyncPill}>
            <Text style={styles.initialSyncText}>{initialSyncMessage}</Text>
          </View>
        ) : null}
      </View>

      <View
        collapsable={false}
        style={[
          styles.listContainer,
          activeTab === 'followUps' && styles.listContainerFollowUps,
        ]}
      >
        <FlashList
          key={activeTab}
          ref={flashListRef}
          data={activeRows}
          extraData={{
            isSelectionMode,
            selectedContactIds,
            isFollowUpSelectionMode,
            selectedFollowUpIds,
            followUpSegment,
          }}
          renderItem={renderItem}
          getItemType={getItemType}
          keyExtractor={keyExtractor}
          maintainVisibleContentPosition={{ disabled: true }}
          keyboardShouldPersistTaps="handled"
          refreshing={isRefreshing}
          onRefresh={() => {
            void handleRefresh();
          }}
          onEndReached={
            activeTab === 'recents'
              ? loadMoreRecents
              : activeTab === 'contacts'
                ? loadMoreContacts
                : loadMoreFollowUps
          }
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
                      ? 'Tap + to add a follow-up, or add a date on any contact note.'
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

        {showAddFab ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              activeTab === 'followUps' ? 'Add follow-up' : 'Add new contact'
            }
            onPress={
              activeTab === 'followUps'
                ? openAddStandaloneFollowUp
                : openAddContact
            }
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
                  {activeFollowUpCount >= 1000 ? '999+' : activeFollowUpCount}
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
        visible={isAddContactVisible}
        mode="create"
        onClose={closeAddContact}
        onSave={handleAddContact}
      />

      <CallNoteDialog
        visible={Boolean(followUpDialogState?.visible)}
        mode={followUpDialogState?.mode ?? 'create'}
        requireFollowUp={Boolean(followUpDialogState?.isStandalone)}
        initialText={followUpDialogState?.initialText ?? ''}
        initialFollowUpAt={followUpDialogState?.initialFollowUpAt ?? null}
        onClose={closeFollowUpDialog}
        onSave={(text, followUpAt) => {
          void handleSaveFollowUpNote(text, followUpAt);
        }}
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
    zIndex: 3,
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
    zIndex: 3,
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
    zIndex: 2,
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
  followUpFilterGroup: {
    gap: 4,
  },
  longPressHint: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
    paddingHorizontal: 2,
  },
  followUpSelectionBar: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.actionBlueTint,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.spaceSm,
    paddingVertical: 4,
    gap: theme.spacing.spaceSm,
  },
  followUpSelectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  followUpCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followUpSelectionCount: {
    ...theme.typography.labelLg,
    color: theme.colors.textHeading,
    fontWeight: '700',
  },
  followUpSelectionActions: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  followUpCompactBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  followUpAllBtnText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  followUpDonePill: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.royalBlue,
  },
  followUpDonePillPressed: {
    backgroundColor: theme.colors.actionBluePressed,
  },
  followUpDonePillText: {
    ...theme.typography.labelMd,
    color: theme.colors.onSecondary,
    fontWeight: '600',
  },
  followUpDeletePill: {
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
  followUpDeletePillPressed: {
    backgroundColor: theme.colors.dangerContainer,
  },
  followUpDeletePillText: {
    ...theme.typography.labelMd,
    color: theme.colors.dangerCritical,
    fontWeight: '600',
  },
  listContainer: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
    overflow: 'hidden',
    zIndex: 1,
  },
  initialSyncPill: {
    alignSelf: 'flex-start',
    backgroundColor: theme.colors.actionBlueTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radii.full,
  },
  initialSyncText: {
    ...theme.typography.labelSm,
    color: theme.colors.royalBlue,
    fontWeight: '600',
  },
  listContainerFollowUps: {
    backgroundColor: theme.colors.surface,
  },
  listContent: {
    paddingHorizontal: theme.spacing.margin,
    paddingTop: theme.spacing.spaceXs,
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
