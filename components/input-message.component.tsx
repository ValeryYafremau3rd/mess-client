import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Buffer } from 'buffer';
import { inspectImage, MAX_IMAGE_BYTES } from '@/api/files/image-crypto';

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
      if (!selected.base64 || (selected.fileSize || 0) > MAX_IMAGE_BYTES)
        throw new Error('Choose one image up to 1 MB');
      inspectImage(new Uint8Array(Buffer.from(selected.base64, 'base64')));
      setImage(selected);
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : 'Image could not be selected',
      );
    } finally {
      setPicking(false);
    }
  };

  const handleSend = async () => {
    if ((!msg.trim() && !image) || sending || picking) return;
    setSending(true);
    try {
      await sendMessage(msg, image);
      setMsg('');
      setImage(undefined);
    } catch {
      // Keep the draft; the conversation screen displays the send error.
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ backgroundColor: '#ffffff' }}>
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
            disabled={sending || picking || Boolean(image)}
            onPress={chooseImage}
            style={{
              padding: 8,
              marginRight: 6,
              opacity: image || sending ? 0.4 : 1,
            }}
          >
            <Ionicons name="image-outline" size={25} color="#2563eb" />
          </Pressable>
        ) : null}
        <TextInput
          value={msg}
          editable={!sending}
          onChangeText={setMsg}
          onSubmitEditing={handleSend}
          placeholder={placeholder}
          placeholderTextColor="#8492a6"
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={(!msg.trim() && !image) || sending || picking}
          style={[
            styles.sendButton,
            ((!msg.trim() && !image) || sending || picking) &&
              styles.sendDisabled,
          ]}
          onPress={handleSend}
        >
          <Ionicons name="arrow-up" size={23} color="#ffffff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
