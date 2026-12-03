import { ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import Avatar from './avatar.component';
import {
  ConversationKind,
  ConversationProfile,
  saveConversation,
} from '@/api/conversation-profile';

/**
 * Edit or create a group/channel profile, validate a selected logo and refresh profile caches after saving.
 *
 * @param props - Component properties.
 * @param props.kind - Whether the conversation is a private group or a public channel.
 * @param props.initial - Existing profile to edit; omit to create a new conversation.
 * @param props.close - Callback closing the editor or modal.
 * @param props.onSaved - Optional callback receiving the saved profile.
 * @param props.children - Content rendered inside the component.
 * @returns The profile editor modal.
 */
export default function ConversationEditor({
  kind,
  initial,
  close,
  onSaved,
  children,
}: {
  kind: ConversationKind;
  initial?: ConversationProfile;
  close: () => void;
  onSaved?: (profile: ConversationProfile) => void;
  children?: ReactNode;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset>();
  const [removeLogo, setRemoveLogo] = useState(false);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const noun = kind === 'groups' ? 'group' : 'channel';

  const save = useMutation({
    mutationFn: () =>
      saveConversation(
        kind,
        initial?.id,
        { name: name.trim(), description: description.trim() },
        image,
        removeLogo,
      ),
    onSuccess: (profile) => {
      void queryClient.invalidateQueries({ queryKey: [kind] });
      void queryClient.invalidateQueries({ queryKey: [noun, profile.id] });
      void queryClient.invalidateQueries({
        queryKey: ['conversation-logo', kind, profile.id],
      });
      onSaved?.(profile);
      close();
    },
    onError: (reason: any) =>
      setError(
        typeof reason.response?.data?.message === 'string'
          ? reason.response.data.message
          : 'Changes could not be saved. Please try again.',
      ),
  });

  const busy = save.isPending || picking;

  /**
   * Select and validate a replacement conversation logo while keeping picker and error state in sync.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const chooseLogo = async () => {
    setError('');
    setPicking(true);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
        quality: 0.9,
      });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      const isSelectedLogoTooLarge =
        (asset.fileSize || asset.file?.size || 0) > 1024 * 1024;

      if (isSelectedLogoTooLarge)
        throw new Error('Choose a JPEG, PNG or WebP image up to 1 MB');
      setImage(asset);
      setRemoveLogo(false);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Logo could not be selected',
      );
    } finally {
      setPicking(false);
    }
  };

  const logo = image?.uri || (removeLogo ? null : initial?.logo || null);

  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title}>
              {initial ? 'Edit' : 'Create'} {noun}
            </Text>
            <View style={styles.logo}>
              <Avatar name={name || noun} avatar={logo} size={72} />
              <View style={{ gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => void chooseLogo()}
                >
                  <Text style={styles.link}>
                    {picking ? 'Opening...' : 'Choose logo'}
                  </Text>
                </Pressable>
                {logo ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => {
                      setImage(undefined);
                      setRemoveLogo(true);
                    }}
                  >
                    <Text style={styles.muted}>Remove logo</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <TextInput
              accessibilityLabel={`${noun} name`}
              placeholder="Name"
              maxLength={80}
              value={name}
              onChangeText={setName}
              editable={!busy}
              style={styles.field}
            />
            <TextInput
              accessibilityLabel={`${noun} description`}
              placeholder="Description (optional)"
              maxLength={280}
              value={description}
              onChangeText={setDescription}
              editable={!busy}
              style={styles.field}
            />
            <Text style={styles.muted}>
              {kind === 'groups'
                ? 'Private group. Members can add people by name.'
                : 'Public channel. Only the owner can post.'}
            </Text>
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={close}
                style={{ padding: 13 }}
              >
                <Text style={styles.muted}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy || name.trim().length < 2}
                onPress={() => {
                  setError('');
                  save.mutate();
                }}
                style={[
                  styles.save,
                  (busy || name.trim().length < 2) && { opacity: 0.5 },
                ]}
              >
                {save.isPending ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={{ color: '#ffffff', fontWeight: '600' }}>
                    {initial ? 'Save changes' : `Create ${noun}`}
                  </Text>
                )}
              </Pressable>
            </View>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    overflow: 'hidden',
  },
  content: { padding: 24, gap: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#172b4d' },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  link: { color: '#2563eb', fontWeight: '600' },
  muted: { color: '#7b8ba3', fontSize: 13, lineHeight: 20 },
  field: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#172b4d',
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  save: {
    backgroundColor: '#2563eb',
    borderRadius: 13,
    padding: 13,
    alignItems: 'center',
    minWidth: 120,
  },
  error: { color: '#b91c1c', fontSize: 13 },
});
