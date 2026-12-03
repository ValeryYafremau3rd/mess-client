import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Render a safe-area-aware page title, subtitle and optional creation action.
 *
 * @param props - Component properties.
 * @param props.title - Primary title displayed by the component.
 * @param props.subtitle - Supporting descriptive or preview text.
 * @param props.onCreate - Optional callback opening the creation interface.
 * @param props.createLabel - Accessible label for the creation action.
 * @returns The page header.
 */
export default function PageHeader({
  title,
  subtitle,
  onCreate,
  createLabel,
}: {
  title: string;
  subtitle: string;
  onCreate?: () => void;
  createLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.header, { paddingTop: Math.max(24, insets.top + 12) }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      {onCreate ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={createLabel}
          onPress={onCreate}
          style={styles.add}
        >
          <Ionicons name="add" size={27} color="#ffffff" />
        </Pressable>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  title: { fontSize: 30, fontWeight: '700', color: '#172b4d' },
  subtitle: { fontSize: 14, color: '#7b8ba3', marginTop: 6 },
  add: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
