import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import useAccountAccess from '@/hooks/useAccountAccess';

const items = [
  {
    route: 'contacts/index',
    label: 'Contacts',
    icon: 'people-outline',
    disabled: false,
  },
  {
    route: 'groups/index',
    label: 'Groups',
    icon: 'grid-outline',
    disabled: false,
  },
  {
    route: 'channels/index',
    label: 'Channels',
    icon: 'chatbubbles-outline',
    disabled: false,
  },
  {
    route: 'account/index',
    label: 'Account',
    icon: 'person-outline',
    disabled: false,
  },
] as const;

/**
 * Render collapsible desktop navigation with account-gated conversation tabs.
 *
 * @param props - Component properties.
 * @param props.state - Tab-navigation state describing the active route.
 * @param props.navigation - Navigation controller used to switch tabs.
 * @returns The desktop navigation sidebar.
 */
export default function DesktopNavigation({
  state,
  navigation,
}: BottomTabBarProps) {
  const { hasAccount } = useAccountAccess();
  const [expanded, setExpanded] = useState(true);
  const current = state.routes[state.index].name;

  return (
    <View style={[styles.sidebar, { width: expanded ? 216 : 76 }]}>
      <View style={[styles.header, !expanded && styles.foldedHeader]}>
        <View style={styles.brandIcon}>
          <Ionicons name="chatbubble-ellipses" size={22} color="#ffffff" />
        </View>
        {expanded ? <Text style={styles.brand}>Mess</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            expanded ? 'Collapse navigation' : 'Expand navigation'
          }
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={styles.toggle}
        >
          <Ionicons
            name={expanded ? 'chevron-back' : 'chevron-forward'}
            size={19}
            color="#8492a6"
          />
        </Pressable>
      </View>
      <View style={styles.menu} accessibilityRole="tablist">
        {items.map((item) => {
          const route = state.routes.find((route) => route.name === item.route);

          if (!route) return null;

          const disabled =
            item.disabled || (item.route !== 'account/index' && !hasAccount);

          const selected =
            !disabled &&
            (current === item.route ||
              (item.route === 'contacts/index' &&
                (current.startsWith('contacts/') || current === 'index')) ||
              (item.route === 'channels/index' &&
                current.startsWith('channels/')) ||
              (item.route === 'groups/index' && current.startsWith('groups/')));

          return (
            <Pressable
              key={item.route}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (current !== route.name && !event.defaultPrevented)
                  navigation.navigate(route.name);
              }}
              onLongPress={() =>
                navigation.emit({ type: 'tabLongPress', target: route.key })
              }
              style={({ pressed }) => [
                styles.item,
                !expanded && styles.foldedItem,
                item.route === 'account/index' && styles.account,
                selected && styles.selected,
                disabled && styles.disabled,
                pressed && !disabled && styles.pressed,
              ]}
            >
              <Ionicons
                name={item.icon}
                size={23}
                color={selected ? '#2563eb' : '#718096'}
              />
              {expanded ? (
                <Text style={[styles.label, selected && styles.selectedLabel]}>
                  {item.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    height: '100%',
    backgroundColor: '#ffffff',
    borderRightWidth: 1,
    borderRightColor: '#e8edf4',
    paddingHorizontal: 12,
    paddingTop: 24,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  foldedHeader: { flexDirection: 'column', gap: 14 },
  brandIcon: {
    width: 36,
    height: 36,
    backgroundColor: '#2563eb',
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { flex: 1, color: '#172b4d', fontWeight: '700', fontSize: 20 },
  toggle: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  menu: { flex: 1, marginTop: 32, gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  foldedItem: { justifyContent: 'center', paddingHorizontal: 0 },
  account: { marginTop: 'auto' },
  selected: { backgroundColor: '#edf3ff' },
  label: { fontSize: 14, fontWeight: '600', color: '#718096' },
  selectedLabel: { color: '#2563eb' },
  disabled: { opacity: 0.4 },
  pressed: { backgroundColor: '#e5edff' },
});
