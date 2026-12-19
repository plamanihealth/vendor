import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { theme } from '../../theme/theme';
import { ServiceChip } from './ServiceChip';

const PREVIEW_CAP = 4;
const SEARCH_THRESHOLD = 8;

export interface ServiceTagsSectionProps {
  services: string[];
}

export const ServiceTagsSection: React.FC<ServiceTagsSectionProps> = React.memo(
  ({ services }) => {
    const [isSheetVisible, setIsSheetVisible] = useState(false);
    const [filterQuery, setFilterQuery] = useState('');

    const totalCount = services.length;
    const previewItems = useMemo(() => services.slice(0, PREVIEW_CAP), [services]);
    const hiddenCount = Math.max(0, totalCount - PREVIEW_CAP);
    const showSearchBox = totalCount >= SEARCH_THRESHOLD;

    const filteredServices = useMemo(() => {
      const normalized = filterQuery.trim().toLowerCase();
      if (!normalized) {
        return services;
      }
      return services.filter((item) => item.toLowerCase().includes(normalized));
    }, [filterQuery, services]);

    if (totalCount === 0) {
      return null;
    }

    const sectionTitle =
      totalCount > 1 ? `Services (${totalCount})` : 'Services';

    const handleOpenSheet = (): void => {
      setFilterQuery('');
      setIsSheetVisible(true);
    };

    const handleCloseSheet = (): void => {
      setIsSheetVisible(false);
    };

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{sectionTitle}</Text>

        <View style={styles.chipsRow}>
          {previewItems.map((service, idx) => (
            <ServiceChip
              key={`${idx}-${service}`}
              label={service}
              variant="subtle"
              numberOfLines={1}
              maxWidth={168}
            />
          ))}

          {hiddenCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${hiddenCount} more services`}
              onPress={handleOpenSheet}
              style={({ pressed }) => [
                styles.morePill,
                pressed && styles.morePillPressed,
              ]}
            >
              <Text style={styles.morePillText}>+{hiddenCount} more</Text>
            </Pressable>
          ) : null}
        </View>

        <Modal
          animationType="fade"
          transparent
          visible={isSheetVisible}
          onRequestClose={handleCloseSheet}
        >
          <View style={styles.scrim}>
            <Pressable style={StyleSheet.absoluteFill} onPress={handleCloseSheet} />

            <View style={styles.sheetCard}>
              <View style={styles.sheetHeader}>
                <View style={styles.sheetTitleGroup}>
                  <Text style={styles.sheetTitle}>Services</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{totalCount}</Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close services list"
                  onPress={handleCloseSheet}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    pressed && styles.closeBtnPressed,
                  ]}
                >
                  <MaterialIcons
                    name="close"
                    size={20}
                    color={theme.colors.textSecondary}
                  />
                </Pressable>
              </View>

              {showSearchBox ? (
                <View style={styles.searchBox}>
                  <MaterialIcons
                    name="search"
                    size={18}
                    color={theme.colors.textOutline}
                  />
                  <TextInput
                    placeholder="Filter services..."
                    placeholderTextColor={theme.colors.textOutline}
                    style={styles.searchInput}
                    value={filterQuery}
                    onChangeText={setFilterQuery}
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                  {filterQuery.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Clear filter"
                      hitSlop={8}
                      onPress={() => setFilterQuery('')}
                      style={styles.clearFilterBtn}
                    >
                      <MaterialIcons
                        name="close"
                        size={14}
                        color={theme.colors.textSecondary}
                      />
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <ScrollView
                style={styles.sheetScroll}
                contentContainerStyle={styles.sheetScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {filteredServices.length === 0 ? (
                  <View style={styles.emptyMatch}>
                    <MaterialIcons
                      name="search-off"
                      size={24}
                      color={theme.colors.textOutline}
                    />
                    <Text style={styles.emptyMatchText}>
                      No services match &ldquo;{filterQuery.trim()}&rdquo;
                    </Text>
                  </View>
                ) : (
                  <View style={styles.allChipsWrap}>
                    {filteredServices.map((service, idx) => (
                      <ServiceChip
                        key={`${idx}-${service}`}
                        label={service}
                        variant="subtle"
                      />
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }
);

ServiceTagsSection.displayName = 'ServiceTagsSection';

const styles = StyleSheet.create({
  section: {
    gap: 6,
  },
  sectionTitle: {
    ...theme.typography.labelMd,
    color: theme.colors.textMuted,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  morePill: {
    borderRadius: theme.radii.full,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: theme.colors.actionBlueTint,
    borderWidth: 1,
    borderColor: theme.colors.noteBubbleBorder,
  },
  morePillPressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  morePillText: {
    ...theme.typography.labelMd,
    fontWeight: '600',
    color: theme.colors.actionBlue,
  },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: theme.colors.dialogScrim,
  },
  sheetCard: {
    height: '68%',
    maxHeight: '72%',
    width: '100%',
    backgroundColor: theme.colors.surfaceCard,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    paddingTop: theme.spacing.spaceLg,
    paddingHorizontal: theme.spacing.spaceLg,
    paddingBottom: theme.spacing.spaceLg,
    gap: theme.spacing.gutterSm,
    ...theme.shadows.level3,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  sheetTitle: {
    ...theme.typography.headlineSm,
    fontWeight: '700',
    color: theme.colors.textHeading,
  },
  countBadge: {
    borderRadius: theme.radii.full,
    paddingHorizontal: 9,
    paddingVertical: 2,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  countBadgeText: {
    ...theme.typography.labelSm,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  searchBox: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant40,
    paddingHorizontal: theme.spacing.spaceMd,
  },
  searchInput: {
    flex: 1,
    ...theme.typography.bodyMd,
    color: theme.colors.textPrimary,
    paddingVertical: 4,
  },
  clearFilterBtn: {
    width: 22,
    height: 22,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    flex: 1,
  },
  sheetScrollContent: {
    paddingBottom: theme.spacing.spaceMd,
  },
  allChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.spaceSm,
  },
  emptyMatch: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.spaceXl,
    gap: theme.spacing.spaceSm,
  },
  emptyMatchText: {
    ...theme.typography.bodySm,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
});
