import { MaterialIcons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CallLogNote } from '../../models/CallLog';
import { theme } from '../../theme/theme';
import {
  formatExactTimeLabel,
  formatFollowUpDateTime,
  isFollowUpOverdue,
} from '../../utils/formatters';
import type {
  PopoverAnchorRect,
  PopoverAnchorView,
} from '../PopoverMenu';

export interface ChatNoteCardProps {
  note: CallLogNote;
  onOpenOptions: (
    note: CallLogNote,
    anchorRect: PopoverAnchorRect
  ) => void;
}

export const ChatNoteCard: React.FC<ChatNoteCardProps> = React.memo(
  ({ note, onOpenOptions }) => {
    const anchorRef = useRef<PopoverAnchorView | null>(null);
    const displayTime = formatExactTimeLabel(note.notedAt, note.timestamp);

    const handleOpenMenu = (): void => {
      const targetView = anchorRef.current;
      if (!targetView) {
        return;
      }
      targetView.measureInWindow((x, y, width, height) => {
        onOpenOptions(note, { x, y, width, height });
      });
    };

    const hasFollowUp = Boolean(note.followUpAt);
    const isPending = note.followUpStatus === 'PENDING';
    const isDone =
      note.followUpStatus === 'DONE' || note.followUpStatus === 'CLEARED';
    const isOverdue = Boolean(
      hasFollowUp && isPending && note.followUpAt && isFollowUpOverdue(note.followUpAt)
    );
    const followUpLabel = note.followUpAt
      ? formatFollowUpDateTime(note.followUpAt)
      : '';

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Long press for note options"
        onLongPress={handleOpenMenu}
        delayLongPress={300}
        style={({ pressed }) => [
          styles.noteCard,
          pressed && styles.noteCardPressed,
        ]}
      >
        <View style={styles.noteContentCol}>
          <Text style={styles.noteText}>{note.text}</Text>

          {hasFollowUp && followUpLabel ? (
            <View
              style={[
                styles.followUpBadge,
                isDone
                  ? styles.followUpBadgeDone
                  : isOverdue
                    ? styles.followUpBadgeOverdue
                    : styles.followUpBadgePending,
              ]}
            >
              <MaterialIcons
                name={isDone ? 'check-circle' : 'event'}
                size={13}
                color={
                  isDone
                    ? theme.colors.success
                    : isOverdue
                      ? theme.colors.danger
                      : theme.colors.actionBlue
                }
              />
              <Text
                style={[
                  styles.followUpBadgeText,
                  isDone
                    ? styles.followUpTextDone
                    : isOverdue
                      ? styles.followUpTextOverdue
                      : styles.followUpTextPending,
                ]}
              >
                {isDone
                  ? `Done • ${followUpLabel}`
                  : isOverdue
                    ? `Overdue • ${followUpLabel}`
                    : `Follow-up • ${followUpLabel}`}
              </Text>
            </View>
          ) : null}

          <Text style={styles.noteTime}>{displayTime}</Text>
        </View>

        <View
          collapsable={false}
          ref={(node) => {
            anchorRef.current = node;
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Note options"
            hitSlop={8}
            onPress={handleOpenMenu}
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
  }
);

ChatNoteCard.displayName = 'ChatNoteCard';

const styles = StyleSheet.create({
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
    gap: 8,
  },
  noteCardPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  noteContentCol: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  noteText: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.colors.textHeading,
  },
  followUpBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
  },
  followUpBadgePending: {
    backgroundColor: theme.colors.actionBlueTint,
  },
  followUpBadgeOverdue: {
    backgroundColor: theme.colors.dangerContainerSoft,
  },
  followUpBadgeDone: {
    backgroundColor: theme.colors.successContainer,
  },
  followUpBadgeText: {
    ...theme.typography.labelSm,
    fontWeight: '600',
  },
  followUpTextPending: {
    color: theme.colors.actionBlue,
  },
  followUpTextOverdue: {
    color: theme.colors.danger,
  },
  followUpTextDone: {
    color: theme.colors.success,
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
  actionPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
});
