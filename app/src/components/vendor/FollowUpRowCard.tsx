import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FollowUpItem } from '../../models/CallLog';
import { theme } from '../../theme/theme';
import {
  formatFollowUpCardPillLabel,
  getInitials,
  isFollowUpOverdue,
} from '../../utils/formatters';

export interface FollowUpRowCardProps {
  item: FollowUpItem;
  variant: 'active' | 'past';
  sectionIso?: string;
  isCalendarSynced?: boolean;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onPressContact: (contactId: string) => void;
  onPressCall: (item: FollowUpItem) => void;
  onPressDone?: (noteId: string) => void;
  onPressEdit?: (item: FollowUpItem) => void;
  onPressToggleCalendar?: (item: FollowUpItem) => void;
  onLongPress?: (noteId: string) => void;
  onToggleSelect?: (noteId: string) => void;
}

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

export const FollowUpRowCard: React.FC<FollowUpRowCardProps> = React.memo(
  ({
    item,
    variant,
    sectionIso,
    isCalendarSynced = false,
    isSelectionMode = false,
    isSelected = false,
    onPressContact,
    onPressCall,
    onPressDone,
    onPressEdit,
    onPressToggleCalendar,
    onLongPress,
    onToggleSelect,
  }) => {
    const isPast = variant === 'past';
    const isOverdue = !isPast && isFollowUpOverdue(item.followUpAt);
    const isStandalone = item.isStandalone || !item.contactId;
    const trimmedNoteText = item.text.trim();

    const initials = isStandalone ? '' : getInitials(item.contactName);
    const avatarBgColor = isSelected
      ? theme.colors.actionBlue
      : isStandalone
        ? theme.colors.actionBlueTint
        : getAvatarBackgroundColor((item.contactId ?? '') || item.contactName);

    const subtitleText = isStandalone
      ? ''
      : item.memoryTag?.trim() ||
        item.company?.trim() ||
        item.location?.trim() ||
        '';

    const accentColor = isPast
      ? theme.colors.success
      : isOverdue
        ? theme.colors.dangerCritical
        : theme.colors.actionBlue;

    const statusIconName: keyof typeof MaterialIcons.glyphMap = isPast
      ? 'check-circle-outline'
      : isOverdue
        ? 'error-outline'
        : 'schedule';

    const statusIconColor = isPast
      ? theme.colors.textSecondary
      : isOverdue
        ? theme.colors.dangerCritical
        : theme.colors.actionBlue;

    const statusLabel = formatFollowUpCardPillLabel(
      item.followUpAt,
      variant,
      isOverdue,
      sectionIso
    );

    const showActionsRow = !isPast || !isStandalone;

    const handleCardPress = isSelectionMode
      ? () => onToggleSelect?.(item.noteId)
      : !isStandalone && item.contactId
        ? () => onPressContact(item.contactId!)
        : undefined;

    const handleCardLongPress =
      !isSelectionMode && onLongPress ? () => onLongPress(item.noteId) : undefined;

    const cardContent = (
      <>
        <View style={[styles.accentBar, { backgroundColor: accentColor }]} />

        <View style={styles.cardBody}>
          <View style={styles.headerRow}>
            <View style={[styles.avatarCircle, { backgroundColor: avatarBgColor }]}>
              {isSelected ? (
                <MaterialIcons
                  name="check"
                  size={17}
                  color={theme.colors.onSecondary}
                />
              ) : isStandalone ? (
                <MaterialIcons
                  name="checklist"
                  size={17}
                  color={theme.colors.actionBlue}
                />
              ) : (
                <Text style={styles.avatarInitials}>{initials}</Text>
              )}
            </View>

            <View style={styles.identityCol}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={styles.contactName}
              >
                {isStandalone ? 'Personal note' : item.contactName}
              </Text>
              {subtitleText ? (
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.subtitleText}>
                  {subtitleText}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                styles.statusPill,
                isPast
                  ? styles.statusPillPast
                  : isOverdue
                    ? styles.statusPillOverdue
                    : styles.statusPillUpcoming,
              ]}
            >
              <MaterialIcons
                name={statusIconName}
                size={13}
                color={statusIconColor}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.statusPillText,
                  isPast
                    ? styles.statusTextPast
                    : isOverdue
                      ? styles.statusTextOverdue
                      : styles.statusTextUpcoming,
                ]}
              >
                {statusLabel}
              </Text>
            </View>
          </View>

          {trimmedNoteText.length > 0 ? (
            <View style={styles.noteBox}>
              <Text numberOfLines={3} ellipsizeMode="tail" style={styles.noteText}>
                {trimmedNoteText}
              </Text>
            </View>
          ) : null}

          {showActionsRow ? (
            <View
              style={styles.actionsRow}
              pointerEvents={isSelectionMode ? 'none' : 'auto'}
            >
              {!isPast && Platform.OS === 'android' && onPressToggleCalendar ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isSelectionMode}
                  accessibilityState={{ selected: isCalendarSynced }}
                  accessibilityLabel={
                    isCalendarSynced
                      ? 'Remove follow-up from phone calendar'
                      : 'Add follow-up to phone calendar'
                  }
                  onPress={() => onPressToggleCalendar(item)}
                  style={({ pressed }) => [
                    styles.iconActionBtn,
                    isCalendarSynced && styles.iconActionBtnActive,
                    pressed && styles.iconActionBtnPressed,
                  ]}
                >
                  <MaterialIcons
                    name={isCalendarSynced ? 'event-available' : 'event'}
                    size={15}
                    color={
                      isCalendarSynced
                        ? theme.colors.actionBlue
                        : theme.colors.textSecondary
                    }
                  />
                </Pressable>
              ) : null}

              {!isPast && onPressEdit ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isSelectionMode}
                  accessibilityLabel="Edit follow-up"
                  onPress={() => onPressEdit(item)}
                  style={({ pressed }) => [
                    styles.iconActionBtn,
                    pressed && styles.iconActionBtnPressed,
                  ]}
                >
                  <MaterialIcons
                    name="edit"
                    size={15}
                    color={theme.colors.textSecondary}
                  />
                </Pressable>
              ) : null}

              {!isStandalone ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isSelectionMode}
                  accessibilityLabel={`Call ${item.contactName}`}
                  onPress={() => onPressCall(item)}
                  style={({ pressed }) => [
                    styles.callBtn,
                    pressed && styles.callBtnPressed,
                  ]}
                >
                  <MaterialIcons
                    name="call"
                    size={14}
                    color={theme.colors.actionBlue}
                  />
                  <Text style={styles.callBtnText}>Call</Text>
                </Pressable>
              ) : null}

              {!isPast && onPressDone ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={isSelectionMode}
                  accessibilityLabel={
                    isStandalone
                      ? 'Mark follow-up done'
                      : `Mark follow-up done for ${item.contactName}`
                  }
                  onPress={() => onPressDone(item.noteId)}
                  style={({ pressed }) => [
                    styles.doneBtn,
                    pressed && styles.doneBtnPressed,
                  ]}
                >
                  <MaterialIcons
                    name="check"
                    size={14}
                    color={theme.colors.onSecondary}
                  />
                  <Text style={styles.doneBtnText}>Done</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </>
    );

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={isSelectionMode ? { selected: isSelected } : undefined}
        onPress={handleCardPress}
        onLongPress={handleCardLongPress}
        style={({ pressed }) => [
          styles.card,
          isSelected && styles.cardSelected,
          pressed && (handleCardPress || handleCardLongPress) && styles.cardPressed,
        ]}
      >
        {cardContent}
      </Pressable>
    );
  }
);

FollowUpRowCard.displayName = 'FollowUpRowCard';

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant40,
    marginBottom: theme.spacing.spaceSm,
    overflow: 'hidden',
    elevation: 0,
  },
  cardSelected: {
    backgroundColor: theme.colors.actionBlueTint,
    borderColor: theme.colors.actionBlue,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  accentBar: {
    width: 3,
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingLeft: theme.spacing.spaceSm + 2,
    paddingRight: theme.spacing.gutterSm,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.spaceSm,
  },
  avatarCircle: {
    width: 32,
    height: 32,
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
  identityCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 1,
  },
  contactName: {
    ...theme.typography.bodyMd,
    fontWeight: '700',
    color: theme.colors.textHeading,
  },
  subtitleText: {
    ...theme.typography.labelSm,
    color: theme.colors.textMuted,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    flexShrink: 0,
    maxWidth: '42%',
  },
  statusPillUpcoming: {
    backgroundColor: theme.colors.actionBlueTint,
    borderColor: theme.colors.noteBubbleBorder,
  },
  statusPillOverdue: {
    backgroundColor: theme.colors.dangerContainerSoft,
    borderColor: theme.colors.dangerContainer,
  },
  statusPillPast: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.border,
  },
  statusPillText: {
    ...theme.typography.labelSm,
    fontWeight: '600',
    flexShrink: 1,
  },
  statusTextUpcoming: {
    color: theme.colors.actionBlue,
  },
  statusTextOverdue: {
    color: theme.colors.dangerCritical,
  },
  statusTextPast: {
    color: theme.colors.textSecondary,
  },
  noteBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderRadius: theme.radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  noteText: {
    ...theme.typography.bodySm,
    lineHeight: 18,
    color: theme.colors.textSubheading,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    minHeight: 30,
  },
  iconActionBtn: {
    height: 30,
    minWidth: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
  },
  iconActionBtnActive: {
    backgroundColor: theme.colors.actionBlueTint,
    borderColor: theme.colors.noteBubbleBorder,
  },
  iconActionBtnPressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  callBtn: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 11,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.actionBlueTint,
    borderWidth: 1,
    borderColor: theme.colors.noteBubbleBorder,
  },
  callBtnPressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  callBtnText: {
    ...theme.typography.labelMd,
    color: theme.colors.actionBlue,
    fontWeight: '600',
  },
  doneBtn: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.royalBlue,
  },
  doneBtnPressed: {
    backgroundColor: theme.colors.actionBluePressed,
  },
  doneBtnText: {
    ...theme.typography.labelMd,
    color: theme.colors.onSecondary,
    fontWeight: '600',
  },
});
