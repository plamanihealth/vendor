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

const DIRECTION_LABEL_MAP: Record<CallDirection, string> = {
  incoming: 'Incoming',
  missed: 'Missed',
  outgoing: 'Outgoing',
};

function buildCallSummaryText(entry: CallLogEntry): string {
  const status = DIRECTION_LABEL_MAP[entry.direction];
  const exactTime = formatExactTimeLabel(entry.calledAt, entry.timeLabel);

  if (entry.direction === 'missed') {
    return `${status} • ${exactTime}`;
  }

  if (
    (entry.durationSeconds !== undefined && entry.durationSeconds > 0) ||
    (entry.durationLabel.length > 0 && entry.durationLabel !== 'Connected')
  ) {
    return `${status} • ${entry.durationLabel} • ${exactTime}`;
  }

  return `${status} • ${exactTime}`;
}

export const CallTimelineItem: React.FC<CallTimelineItemProps> = React.memo(
  ({ entry, onOpenAddNote, onOpenNoteOptions }) => {
    const noteRefs = useRef<Record<string, PopoverAnchorView | null>>({});

    const iconColor =
      entry.direction === 'missed'
        ? theme.colors.danger
        : entry.direction === 'incoming'
          ? theme.colors.successBright
          : theme.colors.secondary;

    const handleNoteLongPress = (noteId: string, noteText: string): void => {
      const targetView = noteRefs.current[noteId];
      if (!targetView) {
        return;
      }
      targetView.measureInWindow((x, y, width, height) => {
        onOpenNoteOptions(entry.id, noteId, noteText, { x, y, width, height });
      });
    };

    return (
      <View style={styles.wrapper}>
        <View style={styles.callCard}>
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add note to call"
            onPress={() => onOpenAddNote(entry.id)}
            style={({ pressed }) => [styles.noteActionBtn, pressed && styles.actionPressed]}
          >
            <MaterialIcons name="add-comment" size={19} color={theme.colors.textSecondary} />
          </Pressable>
        </View>

        {entry.notes.length > 0 ? (
          <View style={styles.notesColumn}>
            {entry.notes.map((note) => {
              const displayTime = formatExactTimeLabel(note.notedAt, note.timestamp);
              return (
                <View
                  key={note.id}
                  collapsable={false}
                  ref={(node) => {
                    noteRefs.current[note.id] = node;
                  }}
                  style={styles.bubbleAnchor}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint="Long press for note options"
                    onLongPress={() => handleNoteLongPress(note.id, note.text)}
                    delayLongPress={300}
                    style={({ pressed }) => [
                      styles.noteBubble,
                      pressed && styles.noteBubblePressed,
                    ]}
                  >
                    <Text style={styles.noteText}>{note.text}</Text>
                    <Text style={styles.noteTime}>{displayTime}</Text>
                  </Pressable>
                </View>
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
    gap: 8,
  },
  callCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surfaceCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 10,
    paddingHorizontal: 12,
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
    fontWeight: '500',
    flexShrink: 1,
  },
  noteActionBtn: {
    width: 34,
    height: 34,
    borderRadius: theme.radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPressed: {
    backgroundColor: theme.colors.surfaceTimeline,
  },
  notesColumn: {
    gap: 8,
  },
  bubbleAnchor: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
  },
  noteBubble: {
    backgroundColor: theme.colors.noteBubbleBg,
    borderWidth: 1,
    borderColor: theme.colors.noteBubbleBorder,
    borderRadius: 12,
    borderTopRightRadius: 3,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 7,
  },
  noteBubblePressed: {
    backgroundColor: theme.colors.noteBubblePressed,
  },
  noteText: {
    fontSize: 15,
    lineHeight: 21,
    color: theme.colors.textHeading,
  },
  noteTime: {
    fontSize: 11,
    lineHeight: 14,
    color: theme.colors.textMuted,
    alignSelf: 'flex-end',
    marginTop: 4,
  },
});
