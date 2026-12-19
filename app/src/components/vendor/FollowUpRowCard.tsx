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
  onPressContact: (vendorId: string) => void;
  onPressCall: (item: FollowUpItem) => void;
  onPressDone?: (noteId: string) => void;
  onPressToggleCalendar?: (item: FollowUpItem) => void;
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
    onPressContact,
    onPressCall,
    onPressDone,
    onPressToggleCalendar,
  }) => {
    const isPast = variant === 'past';
    const isOverdue = !isPast && isFollowUpOverdue(item.followUpAt);
    const initials = getInitials(item.contactName);
    const avatarBgColor = getAvatarBackgroundColor(item.vendorId || item.contactName);

    const subtitleText =
      item.memoryTag?.trim() ||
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

    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onPressContact(item.vendorId)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={[styles.accentBar, { backgroundColor: accentColor }]} />

        <View style={styles.cardBody}>
          <View style={styles.headerRow}>
            <View style={[styles.avatarCircle, { backgroundColor: avatarBgColor }]}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>

            <View style={styles.identityCol}>
              <Text numberOfLines={1} ellipsizeMode="tail" style={styles.contactName}>
                {item.contactName}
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

          <View style={styles.noteBox}>
            <MaterialIcons
              name="event-note"
              size={14}
              color={theme.colors.textMuted}
              style={styles.noteIcon}
            />
            <Text numberOfLines={2} ellipsizeMode="tail" style={styles.noteText}>
              {item.text}
            </Text>
          </View>

          <View style={styles.actionsRow}>
            {!isPast && Platform.OS === 'android' && onPressToggleCalendar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isCalendarSynced }}
                accessibilityLabel={
                  isCalendarSynced
                    ? `Remove ${item.contactName} follow-up from phone calendar`
                    : `Add ${item.contactName} follow-up to phone calendar`
                }
                onPress={() => onPressToggleCalendar(item)}
                style={({ pressed }) => [
                  styles.calendarBtn,
                  isCalendarSynced && styles.calendarBtnSynced,
                  pressed && styles.calendarBtnPressed,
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

            <Pressable
              accessibilityRole="button"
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

            {!isPast && onPressDone ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark follow-up done for ${item.contactName}`}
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
        </View>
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borderVariant40,
    marginBottom: theme.spacing.spaceSm,
    paddingVertical: 10,
    paddingRight: theme.spacing.gutterSm,
    paddingLeft: theme.spacing.spaceSm,
    ...theme.shadows.level2,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  accentBar: {
    width: 3,
    borderRadius: theme.radii.full,
    marginRight: theme.spacing.spaceSm + 2,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    gap: theme.spacing.spaceSm,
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
    maxWidth: '46%',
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: theme.colors.neutralCanvas,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant30,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  noteIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  noteText: {
    flex: 1,
    minWidth: 0,
    ...theme.typography.bodySm,
    lineHeight: 19,
    color: theme.colors.textSubheading,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: theme.spacing.spaceSm,
  },
  calendarBtn: {
    minHeight: 32,
    minWidth: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderVariant50,
  },
  calendarBtnSynced: {
    backgroundColor: theme.colors.actionBlueTint,
    borderColor: theme.colors.noteBubbleBorder,
  },
  calendarBtnPressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  callBtn: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 5,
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
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 13,
    paddingVertical: 5,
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
