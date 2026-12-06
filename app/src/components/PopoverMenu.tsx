import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { theme } from '../theme/theme';

export type PopoverAnchorView = React.ComponentRef<typeof View>;

export interface PopoverAnchorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PopoverMenuItem {
  id: string;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}

export interface PopoverMenuProps {
  visible: boolean;
  anchorRect?: PopoverAnchorRect | null;
  anchorRef?: React.RefObject<PopoverAnchorView | null>;
  items: readonly PopoverMenuItem[];
  onClose: () => void;
}

const DEFAULT_MENU_WIDTH = 188;
const SCREEN_EDGE_PADDING = 12;
const ANCHOR_GAP = 4;
const ESTIMATED_ROW_HEIGHT = 44;
const MENU_VERTICAL_PADDING = 8;

export const PopoverMenu: React.FC<PopoverMenuProps> = React.memo(
  ({ visible, anchorRect, anchorRef, items, onClose }) => {
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const [measuredRect, setMeasuredRect] = useState<PopoverAnchorRect | null>(null);
    const [menuSize, setMenuSize] = useState<{ width: number; height: number } | null>(
      null
    );

    useEffect(() => {
      if (!visible) {
        setMeasuredRect(null);
        return;
      }

      if (anchorRect) {
        setMeasuredRect(anchorRect);
        return;
      }

      if (anchorRef?.current) {
        anchorRef.current.measureInWindow((x, y, width, height) => {
          setMeasuredRect({ x, y, width, height });
        });
      }
    }, [anchorRect, anchorRef, visible]);

    const resolvedRect = anchorRect ?? measuredRect;

    const position = useMemo(() => {
      if (!resolvedRect) {
        return null;
      }

      const menuWidth = menuSize?.width ?? DEFAULT_MENU_WIDTH;
      const estimatedHeight =
        menuSize?.height ?? items.length * ESTIMATED_ROW_HEIGHT + MENU_VERTICAL_PADDING;

      const rawLeft = resolvedRect.x + resolvedRect.width - menuWidth;
      const clampedLeft = Math.min(
        Math.max(SCREEN_EDGE_PADDING, rawLeft),
        Math.max(SCREEN_EDGE_PADDING, windowWidth - menuWidth - SCREEN_EDGE_PADDING)
      );

      const spaceBelow =
        windowHeight - (resolvedRect.y + resolvedRect.height + ANCHOR_GAP);
      const spaceAbove = resolvedRect.y - ANCHOR_GAP;
      const shouldFlipUp =
        spaceBelow < estimatedHeight + SCREEN_EDGE_PADDING &&
        spaceAbove >= estimatedHeight + SCREEN_EDGE_PADDING;

      const top = shouldFlipUp
        ? Math.max(SCREEN_EDGE_PADDING, resolvedRect.y - estimatedHeight - ANCHOR_GAP)
        : Math.min(
            resolvedRect.y + resolvedRect.height + ANCHOR_GAP,
            Math.max(
              SCREEN_EDGE_PADDING,
              windowHeight - estimatedHeight - SCREEN_EDGE_PADDING
            )
          );

      return { left: clampedLeft, top };
    }, [items.length, menuSize, resolvedRect, windowHeight, windowWidth]);

    if (!visible || !position) {
      return null;
    }

    return (
      <Modal
        animationType="fade"
        transparent
        visible={visible}
        onRequestClose={onClose}
      >
        <View style={styles.root}>
          <Pressable
            accessibilityLabel="Close menu"
            onPress={onClose}
            style={StyleSheet.absoluteFill}
          />

          <View
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              if (
                !menuSize ||
                Math.abs(menuSize.width - width) > 1 ||
                Math.abs(menuSize.height - height) > 1
              ) {
                setMenuSize({ width, height });
              }
            }}
            style={[
              styles.card,
              {
                top: position.top,
                left: position.left,
              },
            ]}
          >
            {items.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="menuitem"
                onPress={() => {
                  onClose();
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.itemRow,
                  pressed && styles.itemRowPressed,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.itemLabel,
                    item.destructive && styles.itemLabelDestructive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    );
  }
);

PopoverMenu.displayName = 'PopoverMenu';

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  card: {
    position: 'absolute',
    minWidth: DEFAULT_MENU_WIDTH,
    maxWidth: 240,
    borderRadius: 6,
    backgroundColor: theme.colors.surfaceCard,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 4,
    ...theme.shadows.level2,
  },
  itemRow: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  itemRowPressed: {
    backgroundColor: theme.colors.popoverPressed,
  },
  itemLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '400',
    color: theme.colors.textPrimary,
  },
  itemLabelDestructive: {
    color: theme.colors.dangerCritical,
  },
});
