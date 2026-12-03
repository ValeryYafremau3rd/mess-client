import useWebSocket from '@/hooks/useWebSocket';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { queryClient } from '@/api/query-client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Tabs } from 'expo-router';
import type { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { BottomTabBar } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadDeveloperSettings } from '@/config/api';
import { useMessageStore } from '@/store/message.strore';
import DesktopNavigation from '@/components/desktop-navigation.component';
import useAccountAccess from '@/hooks/useAccountAccess';
import { pruneChannelPosts } from '@/api/websocket/channels';

/**
 * Render a noninteractive tab button while preserving its layout and accessible disabled state.
 *
 * @param props - Component properties.
 * @param props.children - Content rendered inside the component.
 * @param props.style - Navigator-provided tab-button styles.
 * @returns The disabled tab container.
 */
function DisabledTabButton({ children, style }: BottomTabBarButtonProps) {
  return (
    <View
      style={[style, { opacity: 0.4 }]}
      accessibilityRole="tab"
      accessibilityState={{ disabled: true }}
    >
      {children}
    </View>
  );
}

export { queryClient };

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'OFFLINE_CHATS',
  throttleTime: 1000,
});

/**
 * Load persisted endpoint overrides before mounting the application; expose a retry when settings cannot be loaded.
 *
 * @returns The corresponding screen or application layout.
 */
export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  /**
   * Load developer endpoint settings and update bootstrap success or failure state.
   *
   * @returns No value; updates the associated state or resources.
   */
  const load = () => {
    setFailed(false);
    void loadDeveloperSettings()
      .then(() => setReady(true))
      .catch(() => setFailed(true));
  };

  useEffect(load, []);

  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        {failed ? (
          <>
            <Text>Could not load server settings.</Text>
            <Pressable onPress={load}>
              <Text>Retry</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    );

  return (
    <SafeAreaView
      edges={Platform.OS === 'android' ? ['bottom'] : []}
      style={{ flex: 1, backgroundColor: '#ffffff' }}
    >
      <AppLayout />
    </SafeAreaView>
  );
}

/**
 * Provide persisted query caching, account/socket lifecycle effects and responsive account-gated navigation.
 *
 * @returns The corresponding screen or application layout.
 */
function AppLayout() {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= 900;
  const { hasAccount } = useAccountAccess();
  useWebSocket();

  useEffect(() => {
    /**
     * Prune local chats after hydration and remove expired channel posts from the query cache.
     *
     * @returns No value; updates the associated state or resources.
     */
    const prune = () => {
      if (useMessageStore.persist.hasHydrated())
        useMessageStore.getState().pruneExpired();
      pruneChannelPosts();
    };
    const unsubscribe = useMessageStore.persist.onFinishHydration(prune);
    prune();
    const timer = setInterval(prune, 60000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') prune();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
      unsubscribe();
    };
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        maxAge: 1000 * 60 * 60 * 24, // 1 day
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === 'success' && query.meta?.persist !== false,
        },
      }}
    >
      <Tabs
        safeAreaInsets={Platform.OS === 'android' ? { bottom: 0 } : undefined}
        tabBar={(props) =>
          desktop ? (
            <DesktopNavigation {...props} />
          ) : (
            <BottomTabBar {...props} />
          )
        }
        screenOptions={{
          tabBarPosition: desktop ? 'left' : 'bottom',
          tabBarActiveTintColor: '#2563eb',
          tabBarInactiveTintColor: '#8492a6',
          tabBarStyle: {
            backgroundColor: '#ffffff',
            borderTopColor: '#e8edf4',
            paddingTop: 8,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="contacts/index"
          listeners={{
            tabPress: (event) => {
              if (!hasAccount) event.preventDefault();
            },
          }}
          options={{
            title: 'Contacts',
            tabBarButton: hasAccount ? undefined : DisabledTabButton,
            tabBarIcon: ({ color }) => (
              <Ionicons name="people" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="groups/index"
          listeners={{
            tabPress: (event) => {
              if (!hasAccount) event.preventDefault();
            },
          }}
          options={{
            title: 'Groups',
            tabBarButton: hasAccount ? undefined : DisabledTabButton,
            tabBarIcon: ({ color }) => (
              <Ionicons name="grid" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="channels/index"
          listeners={{
            tabPress: (event) => {
              if (!hasAccount) event.preventDefault();
            },
          }}
          options={{
            title: 'Channels',
            tabBarButton: hasAccount ? undefined : DisabledTabButton,
            tabBarIcon: ({ color }) => (
              <Ionicons name="chatbubbles" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="account/index"
          options={{
            title: 'Account',
            tabBarIcon: ({ color }) => (
              <Ionicons name="person" size={24} color={color} />
            ),
          }}
        />

        {/* hidden tabs */}
        <Tabs.Screen
          name="index"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen
          name="contacts/[id]/index"
          options={{
            href: null,
          }}
        />
        <Tabs.Screen name="channels/[id]/index" options={{ href: null }} />
        <Tabs.Screen name="groups/[id]/index" options={{ href: null }} />
        <Tabs.Screen name="developer/index" options={{ href: null }} />
      </Tabs>
    </PersistQueryClientProvider>
  );
}
