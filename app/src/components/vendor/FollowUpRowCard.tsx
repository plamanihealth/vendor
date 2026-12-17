import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FollowUpItem } from '../../models/CallLog';
import { theme } from '../../theme/theme';
import { formatFollowUpDateTime, isFollowUpOverdue } from '../../utils/formatters';

export interface FollowUpRowCardProps {
  item: FollowUpItem;
  variant: 'active' | 'past';
  onPressContact: (vendorId: string) => void;
  onPressCall: (item: FollowUpItem) => void;
  onPressDone?: (noteId: string) => void;
}

export const FollowUpRowCard: React.FC<FollowUpRowCardProps> = React.memo(
  ({ item, variant, onPressContact, onPressCall, onPressDone }) => {
    const isOverdue =
      variant === 'active' && isFollowUpOverdue(item.followUpAt);
    const formattedDate = formatFollowUpDateTime(item.followUpAt);

    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => onPressContact(item.vendorId)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        <View style={styles.topRow}>
          <Text numberOfLines={1} style={styles.contactName}>
            {item.contactName}
          </Text>

          <View
            style={[
              styles.dateBadge,
              variant === 'past'
                ? styles.dateBadgeDone
                : isOverdue
                  ? styles.dateBadgeOverdue
                  : styles.dateBadgePending,
            ]}
          >
            <MaterialIcons
              name={variant === 'past' ? 'check-circle' : 'schedule'}
              size={13}
              color={
                variant === 'past'
                  ? theme.colors.success
                  : isOverdue
                    ? theme.colors.danger
                    : theme.colors.actionBlue
              }
            />
            <Text
              style={[
                styles.dateText,
                variant === 'past'
                  ? styles.dateTextDone
                  : isOverdue
                    ? styles.dateTextOverdue
                    : styles.dateTextPending,
              ]}
            >
              {isOverdue ? `Overdue • ${formattedDate}` : formattedDate}
            </Text>
          </View>
        </View>

        <Text numberOfLines={3} style={styles.noteText}>
          {item.text}
        </Text>

        {variant === 'active' ? (
          <View style={styles.actionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${item.contactName}`}
              onPress={() => onPressCall(item)}
              style={({ pressed }) => [
                styles.callBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <MaterialIcons
                name="call"
                size={16}
                color={theme.colors.secondary}
              />
              <Text style={styles.callBtnText}>Call</Text>
            </Pressable>

            {onPressDone ? (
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
                  size={16}
                  color={theme.colors.onSecondary}
                />
                <Text style={styles.doneBtnText}>Done</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  }
);

FollowUpRowCard.displayName = 'FollowUpRowCard';

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.gutterSm,
    gap: 8,
    marginBottom: 10,
  },
  cardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  contactName: {
    ...theme.typography.labelLg,
    color: theme.colors.textPrimary,
    flex: 1,
    minWidth: 0,
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
    flexShrink: 0,
  },
  dateBadgePending: {
    backgroundColor: theme.colors.actionBlueTint,
  },
  dateBadgeOverdue: {
    backgroundColor: theme.colors.dangerContainerSoft,
  },
  dateBadgeDone: {
    backgroundColor: theme.colors.successContainer,
  },
  dateText: {
    ...theme.typography.labelSm,
    fontWeight: '600',
  },
  dateTextPending: {
    color: theme.colors.actionBlue,
  },
  dateTextOverdue: {
    color: theme.colors.danger,
  },
  dateTextDone: {
    color: theme.colors.success,
  },
  noteText: {
    ...theme.typography.bodyMd,
    color: theme.colors.textHeading,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 2,
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  btnPressed: {
    backgroundColor: theme.colors.surfaceElevated,
  },
  callBtnText: {
    ...theme.typography.labelMd,
    color: theme.colors.secondary,
    fontWeight: '600',
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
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
