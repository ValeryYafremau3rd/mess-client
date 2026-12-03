import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type ConfirmationOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  checkboxLabel?: string;
  onConfirm: (checked?: boolean) => unknown | Promise<unknown>;
};

/**
 * Render a confirmation dialog that blocks repeated actions while a request is pending and displays recoverable errors.
 *
 * @param props - Component properties.
 * @param props.title - Primary title displayed by the component.
 * @param props.message - Explanation of the action shown before confirmation.
 * @param props.confirmLabel - Text on the confirmation button.
 * @param [props.destructive=true] - Whether the confirmation action uses destructive styling.
 * @param props.pending - Whether the confirmation action is running.
 * @param props.error - Recoverable error displayed in the dialog.
 * @param props.onConfirm - Callback invoked when the user confirms.
 * @param props.onCancel - Callback invoked when the user cancels or dismisses the dialog.
 * @returns The modal confirmation interface.
 */
export default function ConfirmationModal({
  title,
  message,
  confirmLabel,
  destructive = true,
  pending,
  error,
  onConfirm,
  onCancel,
  checkboxLabel,
  checked = false,
  onCheckedChange,
}: Omit<ConfirmationOptions, 'onConfirm'> & {
  pending: boolean;
  error: string;
  onConfirm: () => void;
  onCancel: () => void;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View
          style={styles.dialog}
          accessibilityViewIsModal
          onAccessibilityEscape={onCancel}
        >
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>
          {checkboxLabel ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={checkboxLabel}
              accessibilityState={{ checked, disabled: pending }}
              disabled={pending}
              onPress={() => onCheckedChange?.(!checked)}
              style={styles.checkbox}
            >
              <Text style={styles.cancelText}>
                {checked ? '[x]' : '[ ]'} {checkboxLabel}
              </Text>
            </Pressable>
          ) : null}
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={pending}
              onPress={onCancel}
              style={[styles.button, styles.cancel, pending && styles.disabled]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              accessibilityState={{ busy: pending, disabled: pending }}
              disabled={pending}
              onPress={onConfirm}
              style={[
                styles.button,
                { backgroundColor: destructive ? '#b91c1c' : '#2563eb' },
                pending && styles.disabled,
              ]}
            >
              {pending ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.confirmText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    padding: 24,
    gap: 16,
    borderRadius: 22,
    backgroundColor: '#ffffff',
  },
  title: { color: '#172b4d', fontSize: 21, fontWeight: '700' },
  message: { color: '#64748b', fontSize: 14, lineHeight: 22 },
  error: { color: '#b91c1c', fontSize: 13, lineHeight: 20 },
  checkbox: { minHeight: 44, justifyContent: 'center' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  button: {
    minHeight: 44,
    minWidth: 100,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancel: { backgroundColor: '#f1f5f9' },
  cancelText: { color: '#475569', fontWeight: '600' },
  confirmText: { color: '#ffffff', fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
