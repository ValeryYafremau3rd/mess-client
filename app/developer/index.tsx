import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_API_CONFIG,
  getServerOptions,
  normalizeServerOptions,
  saveDeveloperSettings,
  defaultServerOptions,
  SERVICE_NAMES,
  type ServerOptions,
} from '@/config/api';
import { disconnectChatSocket } from '@/api/websocket/client';
import { expireLocalAccount } from '@/api/account-expiry';
import { queryClient } from '@/api/query-client';
import useConfirmation from '@/hooks/useConfirmation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Edit backend host and port overrides, requiring confirmation before clearing the local session and switching servers.
 *
 * @returns The corresponding screen or application layout.
 */
export default function DeveloperOptions() {
  const confirmation = useConfirmation();
  const insets = useSafeAreaInsets();
  const [options, setOptions] = useState(getServerOptions);
  const [error, setError] = useState('');
  const defaultAddress = DEFAULT_API_CONFIG.rest
    ? new URL(DEFAULT_API_CONFIG.rest).hostname
    : '';

  /**
   * Validate endpoint overrides and request confirmation before changing servers and clearing the local session.
   *
   * @param value - Requested host and per-service port overrides.
   * @returns No value; updates the associated state or resources.
   */
  const apply = (value: ServerOptions) => {
    setError('');
    let normalized: ServerOptions;

    try {
      normalized = normalizeServerOptions(value);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Invalid server settings.',
      );
      return;
    }

    if (JSON.stringify(normalized) === JSON.stringify(getServerOptions())) {
      setOptions(normalized);
      return;
    }

    confirmation.ask({
      title: 'Change server settings?',
      message:
        'This clears the account session and chats on this device. Your account on the previous server will remain there.',
      confirmLabel: 'Apply settings',
      onConfirm: async () => {
        try {
          disconnectChatSocket();
          await queryClient.cancelQueries();
          await expireLocalAccount();
          await saveDeveloperSettings(normalized);
          router.replace('/account');
        } catch (reason) {
          setError('Server settings could not be saved. Please try again.');
          throw reason;
        }
      },
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.container}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/account')}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={20} color="#2563eb" />
          <Text style={styles.link}>Account</Text>
        </Pressable>
        <Text style={styles.title}>Developer options</Text>
        <View style={styles.card}>
          <Text nativeID="server-address-label" style={styles.label}>
            Server address
          </Text>
          <TextInput
            accessibilityLabel="Server address"
            accessibilityLabelledBy="server-address-label"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={options.address}
            onChangeText={(value) => {
              setOptions((current) => ({ ...current, address: value }));
              setError('');
            }}
            placeholder={defaultAddress || '192.168.1.100'}
            placeholderTextColor="#8492a6"
            style={styles.input}
          />
          <Text style={styles.hint}>
            Enter a hostname or IP address. All services use this host with the
            ports below. Leave a field empty to use its default.
          </Text>
          <Text style={styles.hint}>
            Default: {defaultAddress || 'Not configured'}
          </Text>
          {SERVICE_NAMES.map((service) => (
            <View key={service} style={{ marginTop: 20 }}>
              <Text style={styles.label}>
                {
                  {
                    rest: 'REST',
                    graphql: 'GraphQL',
                    websocket: 'WebSocket',
                    files: 'Files',
                  }[service]
                }{' '}
                port
              </Text>
              <TextInput
                accessibilityLabel={service + ' port'}
                keyboardType="number-pad"
                autoCorrect={false}
                maxLength={5}
                style={styles.input}
                value={options.ports[service]}
                placeholder={
                  DEFAULT_API_CONFIG[service]
                    ? new URL(DEFAULT_API_CONFIG[service]).port ||
                      (new URL(DEFAULT_API_CONFIG[service]).protocol ===
                      'https:'
                        ? '443'
                        : '80')
                    : 'Not configured'
                }
                placeholderTextColor="#8492a6"
                onChangeText={(value) => {
                  setOptions((current) => ({
                    ...current,
                    ports: { ...current.ports, [service]: value },
                  }));
                  setError('');
                }}
              />
            </View>
          ))}
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            style={styles.save}
            onPress={() => apply(options)}
          >
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.reset}
            onPress={() => apply(defaultServerOptions())}
          >
            <Text style={styles.link}>Reset to default</Text>
          </Pressable>
        </View>
      </View>
      {confirmation.modal}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { flexGrow: 1, padding: 24 },
  container: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#172b4d',
    marginVertical: 20,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e8edf4',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#172b4d',
    marginBottom: 10,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#172b4d',
    fontSize: 16,
  },
  hint: { fontSize: 13, color: '#64748b', lineHeight: 20, marginTop: 12 },
  error: { color: '#b91c1c', marginTop: 12 },
  save: {
    minHeight: 48,
    backgroundColor: '#2563eb',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  saveText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  reset: { alignItems: 'center', padding: 16 },
  link: { color: '#2563eb', fontWeight: '600', fontSize: 14 },
});
