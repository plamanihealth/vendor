import { MaterialIcons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallLogEntry } from '../../models/CallLog';
import type { CallDirection } from '../../models/Vendor';
import { theme } from '../../theme/theme';
import { formatExactTimeLabel } from '../../utils/formatters';
import type {
  PopoverAnchorRect,
  PopoverAnchorView,
} from '../PopoverMenu';

export interface CallTimelineItemProps {
  entry: CallLogEntry;
  onOpenAddNote: (logId: string) => void;
  onOpenNoteOptions: (
    logId: string,
    noteId: string,
    currentText: string,
    anchorRect: PopoverAnchorRect
  ) => void;
}

const DIRECTION_ICON_MAP: Record<CallDirection, keyof typeof MaterialIcons.glyphMap> = {
  incoming: 'call-received',
  missed: 'phone-missed',
  outgoing: 'call-made',
};

function buildCallSummaryText(entry: CallLogEntry): string {
  const exactTime = formatExactTimeLabel(entry.calledAt, entry.timeLabel);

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
    const noteRefs = useRef<Record<string, PopoverAnchorView | null>>({});

    const iconColor =
      entry.direction === 'missed'
        ? theme.colors.danger
        : entry.direction === 'incoming'
          ? theme.colors.successBright
          : theme.colors.actionBlue;

    const handleOpenNoteMenu = (noteId: string, noteText: string): void => {
      const targetView = noteRefs.current[noteId];
      if (!targetView) {
        return;
      }
      targetView.measureInWindow((x, y, width, height) => {
        onOpenNoteOptions(entry.id, noteId, noteText, { x, y, width, height });
      });
    };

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
            {entry.notes.map((note) => {
              const displayTime = formatExactTimeLabel(note.notedAt, note.timestamp);
              return (
                <Pressable
                  key={note.id}
                  accessibilityRole="button"
                  accessibilityHint="Long press for note options"
                  onLongPress={() => handleOpenNoteMenu(note.id, note.text)}
                  delayLongPress={300}
                  style={({ pressed }) => [
                    styles.noteCard,
                    pressed && styles.noteCardPressed,
                  ]}
                >
                  <View style={styles.noteContentCol}>
                    <Text style={styles.noteText}>{note.text}</Text>
                    <Text style={styles.noteTime}>{displayTime}</Text>
                  </View>

                  <View
                    collapsable={false}
                    ref={(node) => {
                      noteRefs.current[note.id] = node;
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Note options"
                      hitSlop={8}
                      onPress={() => handleOpenNoteMenu(note.id, note.text)}
                      style={({ pressed }) => [
                        styles.noteMenuBtn,
                        pressed && styles.actionPressed,
                      ]}
                    >
                      <MaterialIcons
                        name="more-vert"
                        size={18}
                        color={theme.colors.textMuted}
                      />
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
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
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#F4F6F9',
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.actionBlue,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 10,
    gap: 6,
  },
  noteCardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  noteContentCol: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  noteText: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.textHeading,
  },
  noteTime: {
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.textMuted,
  },
  noteMenuBtn: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
