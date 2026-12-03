import { useQuery } from '@tanstack/react-query';
import { fetchConversationLogo } from '@/api/conversation-profile';
import Avatar from './avatar.component';
import type { ConversationKind } from '@/api/conversation-profile';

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
