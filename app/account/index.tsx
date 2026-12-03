import {
  createUser,
  deleteUser,
  updateUser,
  uploadAvatar,
  removeAvatar,
} from '@/api/rest/users.api';
import UserEdit from '@/components/user-edit.component';
import Avatar from '@/components/avatar.component';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import useConfirmation from '@/hooks/useConfirmation';
import { router, type Href } from 'expo-router';

export default function Page() {
  const confirmation = useConfirmation();
  const queryClient = useQueryClient();
  const { setToken, setUser, deleteAccount, token, account } = useAuthStore();
  const deleteChats = useMessageStore((state) => state.deleteAll);
  const [photoError, setPhotoError] = useState('');
  const [picking, setPicking] = useState(false);
  const photoSaved = (user: any) => {
    setUser(user);
    queryClient.invalidateQueries();
  };
  const uploadPhoto = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: photoSaved,
  });
  const deletePhoto = useMutation({
    mutationFn: removeAvatar,
    onSuccess: photoSaved,
  });
  const photoBusy = picking || uploadPhoto.isPending || deletePhoto.isPending;

  const choosePhoto = async () => {
    setPhotoError('');
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.fileSize || 0) > 1024 * 1024) {
        setPhotoError('Choose an image smaller than 1 MB.');
        return;
      }
      await uploadPhoto.mutateAsync(asset);
    } catch (error: any) {
      setPhotoError(
        error.response?.data?.message ||
          'Photo could not be uploaded. Choose a JPEG, PNG or WebP image and try again.',
      );
    } finally {
      setPicking(false);
    }
  };

  const rename = useMutation({
    mutationFn: updateUser,
    onSuccess: (user) => {
      setUser(user);
      queryClient.invalidateQueries();
    },
  });
  const createAccount = useMutation({
    mutationFn: createUser,
    onSuccess: (data) => {
      queryClient.clear();
      setUser(data.user);
      setToken(data.access_token);
    },
  });
  const removeAccount = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      deleteAccount();
      deleteChats();
      queryClient.clear();
    },
  });
  const busy =
    createAccount.isPending ||
    removeAccount.isPending ||
    rename.isPending ||
    photoBusy;
  const error = createAccount.error || removeAccount.error;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Account</Text>
          <Text style={styles.subtitle}>
            Your own corner of the conversation.
          </Text>
        </View>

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
                {token
                  ? account.name || 'Your account'
                  : 'Make yourself at home'}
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
              <Text style={styles.photoHint}>
                JPEG, PNG or WebP · up to 1 MB
              </Text>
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
                Get a memorable, randomly generated name. You can make it your
                own anytime.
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
                    <Ionicons
                      name="add-circle-outline"
                      size={21}
                      color="#ffffff"
                    />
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f9' },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 32 },
  container: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { paddingTop: 48, paddingBottom: 26, paddingHorizontal: 4 },
  title: { fontSize: 30, fontWeight: '700', color: '#172b4d' },
  subtitle: { fontSize: 14, color: '#7b8ba3', marginTop: 6 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e8edf4',
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 23,
    backgroundColor: '#e5edff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 28, fontWeight: '600', color: '#2563eb' },
  identity: { flex: 1 },
  name: { fontSize: 20, fontWeight: '600', color: '#172b4d' },
  caption: { fontSize: 13, color: '#8492a6', marginTop: 5 },
  editor: {
    borderTopWidth: 1,
    borderTopColor: '#eef2f7',
    marginTop: 24,
    paddingTop: 24,
  },
  photoActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  photoText: { fontSize: 14, color: '#2563eb', fontWeight: '600' },
  removePhotoText: { fontSize: 13, color: '#64748b' },
  photoHint: { fontSize: 12, color: '#8492a6', marginTop: 8, marginBottom: 24 },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: '#7b8ba3',
    marginTop: 12,
  },
  createButton: {
    backgroundColor: '#2563eb',
    borderRadius: 15,
    paddingHorizontal: 20,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 9,
    marginTop: 22,
  },
  createText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  busy: { opacity: 0.5 },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 20,
    marginTop: 16,
  },
  infoIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#e8edf4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTitle: { color: '#475569', fontWeight: '600', fontSize: 14 },
  infoText: { color: '#8492a6', fontSize: 13, marginTop: 4, lineHeight: 19 },
  dangerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 24,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e8edf4',
  },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#172b4d' },
  deleteButton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#fff1f2',
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 16,
    marginTop: 18,
  },
  deleteText: { color: '#b91c1c', fontSize: 13, fontWeight: '600' },
  error: { fontSize: 13, color: '#b91c1c', marginTop: 14 },
});
