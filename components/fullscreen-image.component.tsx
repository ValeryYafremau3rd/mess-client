import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Display an already loaded attachment at full size without downloading it again. */
export default function FullscreenImage({
  uri,
  visible,
  onClose,
}: {
  uri: string;
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, onClose]);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated
      onRequestClose={onClose}
    >
      <View
        collapsable={false}
        style={[styles.viewer, { width, height }]}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={styles.image}
          accessibilityLabel="Full screen attachment"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close full screen image"
          onPress={onClose}
          style={[
            styles.close,
            {
              top: Math.max(insets.top, 16),
              right: Math.max(insets.right, 16),
            },
          ]}
        >
          <Ionicons name="close" size={28} color="#ffffff" />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: '#000000' },
  image: { ...StyleSheet.absoluteFillObject },
  close: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(30, 41, 59, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
