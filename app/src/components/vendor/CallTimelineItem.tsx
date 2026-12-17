import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallLogEntry, CallLogNote } from '../../models/CallLog';
import type { CallDirection } from '../../models/Vendor';
import { theme } from '../../theme/theme';
import { formatExactTimeLabel } from '../../utils/formatters';
import type { PopoverAnchorRect } from '../PopoverMenu';
import { ChatNoteCard } from './ChatNoteCard';

export interface CallTimelineItemProps {
  entry: CallLogEntry;
  onOpenAddNote: (logId: string) => void;
  onOpenNoteOptions: (note: CallLogNote, anchorRect: PopoverAnchorRect) => void;
}

const DIRECTION_ICON_MAP: Record<CallDirection, keyof typeof MaterialIcons.glyphMap> = {
  incoming: 'call-received',
  missed: 'phone-missed',
  outgoing: 'call-made',
  manual: 'edit-note',
};

function buildCallSummaryText(entry: CallLogEntry): string {
  const exactTime = formatExactTimeLabel(entry.calledAt, entry.timeLabel);

  if (entry.direction === 'manual') {
    return exactTime;
  }

  if (entry.direction === 'missed') {
    return `${exactTime} • Missed`;
  }

  if (
    (entry.durationSeconds !== undefined && entry.durationSeconds > 0) ||
    (entry.durationLabel.length > 0 && entry.durationLabel !== 'Connected')
  ) {
    return `${exactTime} • ${entry.durationLabel}`;
  }

  return exactTime;
}

export const CallTimelineItem: React.FC<CallTimelineItemProps> = React.memo(
  ({ entry, onOpenAddNote, onOpenNoteOptions }) => {
    const iconColor =
      entry.direction === 'missed'
        ? theme.colors.danger
        : entry.direction === 'incoming'
          ? theme.colors.successBright
          : theme.colors.actionBlue;

    const noteCount = entry.notes.length;

    return (
      <View style={styles.wrapper}>
        <View style={styles.callRow}>
          <View style={styles.callMeta}>
            <MaterialIcons
              name={DIRECTION_ICON_MAP[entry.direction]}
              size={18}
              color={iconColor}
            />
            <Text numberOfLines={1} style={styles.callSummaryText}>
              {buildCallSummaryText(entry)}
            </Text>
          </View>

          {noteCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add note to call (${noteCount} notes)`}
              onPress={() => onOpenAddNote(entry.id)}
              style={({ pressed }) => [
                styles.noteCountBadge,
                pressed && styles.noteCountBadgePressed,
              ]}
            >
              <MaterialIcons
                name="chat-bubble-outline"
                size={13}
                color={theme.colors.actionBlue}
              />
              <Text style={styles.noteCountText}>{noteCount}</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add note to call"
              onPress={() => onOpenAddNote(entry.id)}
              style={({ pressed }) => [
                styles.noteActionBtn,
                pressed && styles.actionPressed,
              ]}
            >
              <MaterialIcons
                name="add-comment"
                size={18}
                color={theme.colors.textMuted}
              />
            </Pressable>
          )}
        </View>

        {noteCount > 0 ? (
          <View style={styles.notesColumn}>
            {entry.notes.map((note) => (
              <ChatNoteCard
                key={note.id}
                note={note}
                onOpenOptions={onOpenNoteOptions}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  }
);

CallTimelineItem.displayName = 'CallTimelineItem';

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderVariant30,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.spaceSm,
  },
  callMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  callSummaryText: {
    ...theme.typography.bodyMd,
    color: theme.colors.textHeading,
    fontWeight: '600',
    flexShrink: 1,
  },
  noteCountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.noteBubbleBg,
    borderRadius: theme.radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  noteCountBadgePressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  noteCountText: {
    ...theme.typography.labelSm,
    color: theme.colors.actionBlue,
    fontWeight: '700',
  },
  noteActionBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  notesColumn: {
    marginLeft: 28,
    gap: 8,
  },
});
