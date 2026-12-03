import { fetchAvatar } from '@/api/rest/users.api';
import useAuthStore from '@/store/account.store';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';

type Props = {
  userId?: string | number;
  name?: string;
  avatar?: string | null;
  size?: number;
};

/**
 * Render a supplied or remotely loaded account avatar with an initial-letter fallback.
 *
 * @param props - Component properties.
 * @param props.userId - Account identifier used to fetch the avatar.
 * @param props.name - Display name used for labels or an initial fallback.
 * @param props.avatar - Avatar data URL; undefined allows fetching and null selects the fallback.
 * @param [props.size=52] - Avatar width and height in layout units.
 * @returns The avatar image or initial-letter placeholder.
 */
export default function Avatar({ userId, name, avatar, size = 52 }: Props) {
  const token = useAuthStore((state) => state.token);

  const { data } = useQuery({
    queryKey: ['avatar', userId],
    queryFn: () => fetchAvatar(userId!),
    enabled: Boolean(token && userId && avatar === undefined),
    staleTime: 60000,
  });

  const source = avatar !== undefined ? avatar : data;
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [source]);
  const shape = { width: size, height: size, borderRadius: size * 0.36 };

  return (
    <View
      style={[
        shape,
        {
          overflow: 'hidden',
          backgroundColor: '#e5edff',
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      {source && !failed ? (
        <Image
          source={{ uri: source }}
          style={shape}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessibilityLabel={`${name || 'Account'} photo`}
        />
      ) : (
        <Text
          style={{ fontSize: size * 0.4, fontWeight: '600', color: '#2563eb' }}
        >
          {(name || '?').slice(0, 1).toUpperCase()}
        </Text>
      )}
    </View>
  );
}
