import { type ReactNode, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { deleteChatHistory } from '@/api/websocket/deletion';
import useConfirmation from '@/hooks/useConfirmation';

type ChatAction = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
};

/** Shared overflow menu for conversation management and local history clearing. */
export default function ChatActionsMenu({
  chatId,
  title,
  actions = [],
  children,
}: {
  chatId: string;
  title: string;
  actions?: ChatAction[];
  children?: (close: () => void) => ReactNode;
}) {
  const confirmation = useConfirmation();
  const trigger = useRef<View>(null);
  const [position, setPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const { width, height } = useWindowDimensions();
  const close = () => setPosition(null);
  const items: ChatAction[] = [
    ...actions,
    {
      label: 'Clear chat',
      destructive: true,
      onPress: () =>
        confirmation.ask({
          title: 'Clear chat?',
          message: `Remove all messages in ${title}? Select the checkbox to also remove them for recipients.`,
          confirmLabel: 'Clear chat',
          checkboxLabel: 'Also delete for recipient(s)',
          onConfirm: (checked) => deleteChatHistory(chatId, !!checked),
        }),
    },
  ];

  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel="Chat actions"
        accessibilityState={{ expanded: !!position }}
        style={styles.trigger}
        onPress={() =>
          trigger.current?.measureInWindow((x, y, w, h) => {
            setPosition({
              top: Math.min(y + h, height - 120),
              right: Math.max(12, width - x - w),
            });
          })
        }
      >
        <Ionicons name="ellipsis-vertical" size={24} color="#64748b" />
      </Pressable>
      <Modal
        visible={!!position}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Close chat actions"
          />
          <View
            style={[
              styles.menu,
              position,
              {
                maxWidth: width - 24,
                maxHeight: Math.max(100, height - (position?.top || 0) - 24),
              },
            ]}
            accessibilityViewIsModal
            onAccessibilityEscape={close}
          >
            <ScrollView>
              <View style={styles.management}>{children?.(close)}</View>
              {items.map((action) => (
                <Pressable
                  key={action.label}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !!action.disabled }}
                  disabled={action.disabled}
                  style={[styles.item, action.disabled && styles.disabled]}
                  onPress={() => {
                    close();
                    action.onPress();
                  }}
                >
                  <Text
                    style={[
                      styles.label,
                      action.destructive && styles.destructive,
                    ]}
                  >
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {confirmation.modal}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.15)' },
  menu: {
    position: 'absolute',
    width: 220,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 6,
    elevation: 8,
    boxShadow: '0 4px 20px rgba(15,23,42,0.18)',
  },
  item: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  label: { fontSize: 14, fontWeight: '600', color: '#172b4d' },
  destructive: { color: '#b91c1c' },
  disabled: { opacity: 0.5 },
  management: { paddingHorizontal: 10, gap: 8 },
});
