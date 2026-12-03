import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '@/components/avatar.component';
import UserEdit from '@/components/user-edit.component';
import type useAccountProfile from '@/hooks/account/useAccountProfile';
import type useConfirmation from '@/hooks/useConfirmation';
import { styles } from './account.styles';

/**
 * Render account identity, photo controls and the account creation or profile form.
 * @param props - Account state and actions provided by the profile hook.
 * @returns The account profile card.
 */
export default function AccountProfileCard({
  profile,
  confirmation,
}: {
  profile: ReturnType<typeof useAccountProfile>;
  confirmation: ReturnType<typeof useConfirmation>;
}) {
  const {
    token,
    account,
    busy,
    error,
    photoBusy,
    photoError,
    choosePhoto,
    setPhotoError,
    deletePhoto,
    rename,
    createAccount,
  } = profile;

  return (
    <View style={styles.card}>
      <View style={styles.profile}>
        {token ? (
          <Avatar
            userId={account.id}
            name={account.name}
            avatar={account.avatar}
            size={64}
          />
        ) : (
          <View style={styles.avatar}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={32}
              color="#2563eb"
            />
          </View>
        )}
        <View style={styles.identity}>
          <Text style={styles.name}>
            {token ? account.name || 'Your account' : 'Make yourself at home'}
          </Text>
          <Text style={styles.caption}>
            {token
              ? `Account #${account.id}`
              : "A name, and you're ready to chat."}
          </Text>
          {token && account.expiresAt ? (
            <Text style={styles.caption}>
              Offline expiry {new Date(account.expiresAt).toLocaleString()}
            </Text>
          ) : null}
        </View>
      </View>

      {token ? (
        <View style={styles.editor}>
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={choosePhoto}
              disabled={busy}
              style={styles.photoButton}
            >
              {photoBusy ? (
                <ActivityIndicator color="#2563eb" />
              ) : (
                <Ionicons name="camera-outline" size={18} color="#2563eb" />
              )}
              <Text style={styles.photoText}>
                {account.avatar ? 'Change photo' : 'Add photo'}
              </Text>
            </Pressable>
            {account.avatar ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  confirmation.ask({
                    title: 'Remove photo?',
                    message: 'Your account will use its initial instead.',
                    confirmLabel: 'Remove photo',
                    onConfirm: () => {
                      setPhotoError('');
                      return deletePhoto.mutateAsync();
                    },
                  });
                }}
                style={styles.photoButton}
              >
                <Text style={styles.removePhotoText}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.photoHint}>JPEG, PNG or WebP · up to 1 MB</Text>
          {photoError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {photoError}
            </Text>
          ) : null}
          <UserEdit
            key={account.id}
            user={account}
            onChange={rename.mutateAsync}
            saving={rename.isPending || photoBusy}
          />
        </View>
      ) : (
        <>
          <Text style={styles.description}>
            Get a memorable, randomly generated name. You can make it your own
            anytime.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={[styles.createButton, busy && styles.busy]}
            onPress={() => createAccount.mutate()}
            disabled={busy}
          >
            {createAccount.isPending ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Ionicons name="add-circle-outline" size={21} color="#ffffff" />
                <Text style={styles.createText}>Create account</Text>
              </>
            )}
          </Pressable>
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          Something went wrong. Please try again.
        </Text>
      ) : null}
    </View>
  );
}
