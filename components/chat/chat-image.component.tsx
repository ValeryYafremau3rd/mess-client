import { downloadImage } from '@/api/files/client';
import {
  decryptImage,
  inspectImage,
  MessageImage,
  validPublicImage,
} from '@/api/files/image-crypto';
import { Buffer } from 'buffer';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';

export default function ChatImage({
  image,
  messageId,
  from,
  to,
}: {
  image: MessageImage;
  messageId: string;
  from: string;
  to: string;
}) {
  const [uri, setUri] = useState<string>();
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setUri(undefined);
    setError('');
    const remaining = Date.parse(image.expiresAt) - Date.now();
    if (remaining <= 0) {
      setError('Image expired');
      return;
    }
    const timer = setTimeout(() => {
      active = false;
      controller.abort();
      setUri(undefined);
      setError('Image expired');
    }, remaining);
    void downloadImage(image.id, controller.signal)
      .then((ciphertext) => {
        if (!active) return;
        let plain: Uint8Array;
        if (image.public) {
          if (
            !validPublicImage(image, messageId) ||
            ciphertext.length !== image.bytes ||
            inspectImage(ciphertext).mediaType !== image.mediaType
          )
            throw new Error('Invalid public image');
          plain = ciphertext;
        } else {
          plain = decryptImage(ciphertext, image, { messageId, from, to });
        }
        setUri(
          `data:${image.mediaType};base64,${Buffer.from(plain).toString('base64')}`,
        );
      })
      .catch((reason) => {
        if (active)
          setError(
            reason.response?.status === 404
              ? 'Image expired or unavailable'
              : 'Image could not be loaded',
          );
      });
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [image, messageId, from, to]);
  return (
    <View
      style={{
        width: 220,
        height: 180,
        maxWidth: '100%',
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: '#e2e8f0',
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: 4,
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{ width: '100%', height: '100%' }}
          accessibilityLabel="Received image"
          onError={() => {
            setUri(undefined);
            setError('Image could not be displayed');
          }}
        />
      ) : error ? (
        <Text
          style={{
            color: '#475569',
            fontSize: 12,
            padding: 12,
            textAlign: 'center',
          }}
        >
          {error}
        </Text>
      ) : (
        <ActivityIndicator color="#2563eb" />
      )}
    </View>
  );
}
