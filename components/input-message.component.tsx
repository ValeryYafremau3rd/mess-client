import React, { useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Image,
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Buffer } from 'buffer';
import { inspectImage, MAX_IMAGE_BYTES } from '@/api/files/image-crypto';

/**
 * Compose text with an optional validated image, preserve failed drafts and prevent overlapping sends.
 *
 * @param props - Component properties.
 * @param props.sendMessage - Asynchronous callback publishing the composed text and optional image.
 * @param [props.allowImages=true] - Whether image selection is available.
 * @param [props.placeholder='Type a message...'] - Text displayed while the input is empty.
 * @param [props.imageHint='Encrypted - expires in 1 hour'] - Supporting text describing the selected attachment.
 * @returns The message composer and selected-image preview.
 */
export default function InputMessage({
  sendMessage,
  allowImages = true,
  placeholder = 'Type a message...',
  imageHint = 'Encrypted - expires in 1 hour',
}: {
  sendMessage: (
    text: string,
    image?: ImagePicker.ImagePickerAsset,
  ) => Promise<unknown>;
  allowImages?: boolean;
  placeholder?: string;
  imageHint?: string;
}) {
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset>();
  const [imageError, setImageError] = useState('');
  const [picking, setPicking] = useState(false);
  const sendInProgress = useRef(false);

  const canSend = Boolean(msg.trim() || image) && !sending && !picking;
  const canAttachImage = !sending && !picking && !image;

  /**
   * Select a single image with base64 data and validate its type, dimensions and byte size before attaching it.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const chooseImage = async () => {
    setImageError('');
    setPicking(true);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
        base64: true,
        quality: 0.9,
      });

      if (result.canceled) return;

      const selected = result.assets[0];
      const imageBase64 = selected.base64;
      const hasInvalidSelectedImage =
        !imageBase64 || (selected.fileSize || 0) > MAX_IMAGE_BYTES;

      if (hasInvalidSelectedImage)
        throw new Error('Choose one image up to 1 MB');

      inspectImage(new Uint8Array(Buffer.from(imageBase64, 'base64')));
      setImage(selected);
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : 'Image could not be selected',
      );
    } finally {
      setPicking(false);
    }
  };

  /**
   * Submit the current text/image draft once and clear it only after success; keep it on failure.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const handleSend = async () => {
    const shouldSkipSend = !canSend || sendInProgress.current;

    if (shouldSkipSend) return;

    sendInProgress.current = true;
    setSending(true);

    try {
      await sendMessage(msg, image);

      setMsg('');
      setImage(undefined);
    } catch {
      // Keep the draft; the conversation screen displays the send error.
    } finally {
      sendInProgress.current = false;
      setSending(false);
    }
  };

  return (
    <View style={styles.composer}>
      {image ? (
        <View style={styles.preview}>
          <Image
            source={{ uri: image.uri }}
            style={{ width: 64, height: 64, borderRadius: 10 }}
            accessibilityLabel="Selected image"
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.previewTitle}>1 photo attached</Text>
            <Text style={styles.previewHint}>{imageHint}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove attached image"
            disabled={sending}
            onPress={() => setImage(undefined)}
            style={{ padding: 10 }}
          >
            <Ionicons name="close" size={22} color="#64748b" />
          </Pressable>
        </View>
      ) : null}
      {imageError ? (
        <Text
          accessibilityRole="alert"
          style={{ color: '#b91c1c', paddingHorizontal: 20, paddingTop: 10 }}
        >
          {imageError}
        </Text>
      ) : null}
      <View style={styles.inputArea}>
        {allowImages ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Attach one image, up to 1 MB"
            disabled={!canAttachImage}
            onPress={chooseImage}
            style={{
              padding: 8,
              marginRight: 6,
              opacity: canAttachImage ? 1 : 0.4,
            }}
          >
            {picking ? (
              <ActivityIndicator color="#2563eb" />
            ) : (
              <Ionicons name="image-outline" size={25} color="#2563eb" />
            )}
          </Pressable>
        ) : null}
        <TextInput
          value={msg}
          editable={!sending}
          accessibilityLabel="Message"
          multiline
          submitBehavior="newline"
          onChangeText={setMsg}
          onKeyPress={(event) => {
            const nativeEvent =
              event.nativeEvent as typeof event.nativeEvent & {
                shiftKey?: boolean;
                isComposing?: boolean;
                keyCode?: number;
              };
            const shouldSendOnEnter =
              Platform.OS === 'web' &&
              nativeEvent.key === 'Enter' &&
              !nativeEvent.shiftKey &&
              !nativeEvent.isComposing &&
              nativeEvent.keyCode !== 229;

            if (shouldSendOnEnter) {
              event.preventDefault();
              void handleSend();
            }
          }}
          placeholder={placeholder}
          placeholderTextColor="#8492a6"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sending ? 'Sending message' : 'Send message'}
          accessibilityState={{ disabled: !canSend, busy: sending }}
          disabled={!canSend}
          style={[styles.sendButton, !canSend && styles.sendDisabled]}
          onPress={handleSend}
        >
          {sending ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Ionicons name="arrow-up" size={23} color="#ffffff" />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { backgroundColor: '#fff' },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  previewTitle: { fontSize: 14, fontWeight: '600', color: '#172b4d' },
  previewHint: { fontSize: 12, color: '#8492a6', marginTop: 5 },
  inputArea: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#e8edf4',
  },
  input: {
    flex: 1,
    maxHeight: 140,
    minHeight: 44,
    textAlignVertical: 'top',
    backgroundColor: '#f1f5f9',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 15,
    color: '#172b4d',
    marginRight: 10,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: '#b8c9e7' },
});
