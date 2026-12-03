import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import useAccountProfile from '@/hooks/account/useAccountProfile';
import useConfirmation from '@/hooks/useConfirmation';
import AccountProfileCard from '@/components/account/account-profile-card.component';
import { styles } from '@/components/account/account.styles';
import { clearLocalHistory } from '@/api/local-history';

/**
 * Render temporary-account creation, profile editing, avatar management and confirmed account deletion.
 *
 * @returns The corresponding screen or application layout.
 */
export default function Page() {
  const confirmation = useConfirmation();
  const profile = useAccountProfile();
  const { token, busy, removeAccount } = profile;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Account</Text>
          <Text style={styles.subtitle}>
            Your own corner of the conversation.
          </Text>
        </View>

        <AccountProfileCard profile={profile} confirmation={confirmation} />

        {Platform.OS === 'web' && (
          <a
            href="/app-release.apk"
            download="app-release.apk"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: 20,
              borderRadius: 16,
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              fontSize: 16,
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <Ionicons name="download-outline" size={23} color="#2563eb" />
            Download Android APK
          </a>
        )}

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons name="time-outline" size={23} color="#64748b" />
          </View>
          <View style={styles.identity}>
            <Text style={styles.infoTitle}>A lighter message history</Text>
            <Text style={styles.infoText}>
              Messages are kept for up to 1 hour.
            </Text>
            <Text style={styles.infoText}>
              Accounts are deleted after 24 hours offline.
            </Text>
          </View>
        </View>

        <Pressable
          style={styles.infoCard}
          accessibilityRole="button"
          onPress={() => router.push('/developer' as Href)}
        >
          <Ionicons name="code-slash-outline" size={23} color="#64748b" />
          <Text style={styles.infoTitle}>Developer options</Text>
          <Ionicons name="chevron-forward" size={18} color="#8492a6" />
        </Pressable>

        <View style={styles.dangerCard}>
          <Text style={styles.sectionTitle}>Clear all history</Text>
          <Text style={styles.description}>
            Remove all messages and attachments from chats, groups, and channels
            on this device.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={[styles.deleteButton, busy && styles.busy]}
            onPress={() =>
              confirmation.ask({
                title: 'Clear all history?',
                message:
                  'This removes all local messages and attachments on this device. Other people keep their copies. This cannot be undone.',
                confirmLabel: 'Clear all history',
                onConfirm: () => clearLocalHistory(),
              })
            }
          >
            <Ionicons name="trash-outline" size={17} color="#b91c1c" />
            <Text style={styles.deleteText}>Clear all history</Text>
          </Pressable>
        </View>

        {token ? (
          <View style={styles.dangerCard}>
            <Text style={styles.sectionTitle}>Delete account</Text>
            <Text style={styles.description}>
              Remove your account and clear the chats on this device.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                confirmation.ask({
                  title: 'Delete account?',
                  message:
                    'This deletes your account, all groups and channels you own, and the chats on this device. This cannot be undone.',
                  confirmLabel: 'Delete account',
                  onConfirm: () => removeAccount.mutateAsync(),
                })
              }
              disabled={busy}
              style={[styles.deleteButton, busy && styles.busy]}
            >
              {removeAccount.isPending ? (
                <ActivityIndicator color="#b91c1c" />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={17} color="#b91c1c" />
                  <Text style={styles.deleteText}>Delete account</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
      {confirmation.modal}
    </ScrollView>
  );
}
