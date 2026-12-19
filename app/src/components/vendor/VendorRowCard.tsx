import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallLogEntry } from '../../models/CallLog';
import type { CallDirection, MyContact } from '../../models/Vendor';
import { theme } from '../../theme/theme';
import { Avatar } from '../ui/Avatar';

export interface VendorRowCardProps {
  contact: MyContact;
  variant?: 'recents' | 'contacts';
  callLog?: CallLogEntry;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onPress: (contact: MyContact) => void;
  onLongPress?: (contact: MyContact) => void;
  onCallPress: (contact: MyContact) => void;
}

const DIRECTION_ICON_MAP: Record<CallDirection, keyof typeof MaterialIcons.glyphMap> = {
  incoming: 'call-received',
  missed: 'call-missed',
  outgoing: 'call-made',
  manual: 'edit-note',
};

export const VendorRowCard: React.FC<VendorRowCardProps> = React.memo(
  ({
    contact,
    variant = 'recents',
    callLog,
    isSelectionMode = false,
    isSelected = false,
    onPress,
    onLongPress,
    onCallPress,
  }) => {
    const direction = callLog?.direction ?? contact.callDirection;
    const timeLabel = callLog?.timeLabel ?? contact.lastCallTime;
    const isMissed = direction === 'missed';
    const memoryTagText = contact.memoryTag.trim();

    const directionColor =
      direction === 'incoming'
        ? theme.colors.success
        : direction === 'missed'
          ? theme.colors.danger
          : theme.colors.secondary;

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          memoryTagText ? `${contact.name}, ${memoryTagText}` : contact.name
        }
        accessibilityState={isSelectionMode ? { selected: isSelected } : undefined}
        onPress={() => onPress(contact)}
        onLongPress={onLongPress ? () => onLongPress(contact) : undefined}
        delayLongPress={300}
        style={({ pressed }) => [
          styles.row,
          isSelected && styles.rowSelected,
          pressed && styles.rowPressed,
        ]}
      >
        {isSelectionMode ? (
          <View
            style={[
              styles.checkbox,
              isSelected ? styles.checkboxSelected : styles.checkboxUnselected,
            ]}
          >
            {isSelected ? (
              <MaterialIcons name="check" size={14} color={theme.colors.onSecondary} />
            ) : null}
          </View>
        ) : null}

        <Avatar
          name={contact.name}
          imageUri={'avatarUri' in contact && typeof contact.avatarUri === 'string' ? contact.avatarUri : undefined}
          size="md"
          tone={contact.avatarTone ?? 'secondary'}
        />

        <View style={styles.infoColumn}>
          <Text numberOfLines={1} style={styles.vendorName}>
            {contact.name}
          </Text>
          {memoryTagText ? (
            <Text numberOfLines={1} style={styles.memoryTag}>
              {memoryTagText}
            </Text>
          ) : null}
        </View>

        {variant === 'recents' ? (
          <View style={styles.rightColumn}>
            <View style={styles.timeRow}>
              <MaterialIcons
                name={DIRECTION_ICON_MAP[direction]}
                size={14}
                color={directionColor}
              />
              <Text style={[styles.timeText, isMissed && styles.timeMissed]}>
                {timeLabel}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${contact.name}`}
              hitSlop={6}
              onPress={() => onCallPress(contact)}
              style={({ pressed }) => [styles.callButton, pressed && styles.callButtonPressed]}
            >
              <MaterialIcons name="call" size={20} color={theme.colors.secondary} />
            </Pressable>
          </View>
        ) : !isSelectionMode ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Call ${contact.name}`}
            hitSlop={6}
            onPress={() => onCallPress(contact)}
            style={({ pressed }) => [styles.callButton, pressed && styles.callButtonPressed]}
          >
            <MaterialIcons name="call" size={20} color={theme.colors.secondary} />
          </Pressable>
        ) : null}
      </Pressable>
    );
  }
);

VendorRowCard.displayName = 'VendorRowCard';

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.gutterSm,
    paddingVertical: 10,
    paddingHorizontal: theme.spacing.spaceSm,
    borderRadius: theme.radii.md,
  },
  rowSelected: {
    backgroundColor: theme.colors.actionBlueTint,
  },
  rowPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkboxUnselected: {
    borderWidth: 1.5,
    borderColor: theme.colors.borderVariant,
    backgroundColor: theme.colors.surfaceCard,
  },
  checkboxSelected: {
    backgroundColor: theme.colors.royalBlue,
    borderWidth: 1.5,
    borderColor: theme.colors.royalBlue,
  },
  infoColumn: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  vendorName: {
    ...theme.typography.labelLg,
    color: theme.colors.textPrimary,
  },
  memoryTag: {
    ...theme.typography.bodySm,
    color: theme.colors.secondary,
  },
  rightColumn: {
    alignItems: 'flex-end',
    gap: 6,
    flexShrink: 0,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  timeMissed: {
    color: theme.colors.danger,
  },
  callButton: {
    width: 40,
    height: 40,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonPressed: {
    backgroundColor: theme.colors.secondaryFixed,
    transform: [{ scale: 0.92 }],
  },
});
