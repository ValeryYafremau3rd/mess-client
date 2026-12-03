import { useQuery } from '@tanstack/react-query';
import { fetchConversationLogo } from '@/api/conversation-profile';
import Avatar from './avatar.component';
import type { ConversationKind } from '@/api/conversation-profile';

/**
 * Render a group or channel logo, fetching its REST profile when the supplied logo is undefined.
 *
 * @param props - Component properties.
 * @param props.kind - Whether the conversation is a private group or a public channel.
 * @param props.id - Conversation identifier used for profile lookup.
 * @param props.name - Display name used for labels or an initial fallback.
 * @param props.logo - Supplied logo data URL; undefined allows fetching and null selects the fallback.
 * @param props.size - Avatar width and height in layout units.
 * @returns The conversation logo or name-initial fallback.
 */
export default function ConversationAvatar({
  kind,
  id,
  name,
  logo,
  size,
}: {
  kind: ConversationKind;
  id?: string;
  name?: string;
  logo?: string | null;
  size?: number;
}) {
  // Elasticsearch results contain public text metadata; logos come from REST.
  const profile = useQuery({
    queryKey: ['conversation-logo', kind, id],
    queryFn: () => fetchConversationLogo(kind, id!),
    enabled: Boolean(id && logo === undefined),
    staleTime: 60000,
    meta: { persist: false },
  });
  return (
    <Avatar
      name={name}
      avatar={logo === undefined ? profile.data || null : logo}
      size={size}
    />
  );
}
