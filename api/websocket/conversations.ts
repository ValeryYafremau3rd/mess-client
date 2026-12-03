import { messageTime, retainMessages } from './message-retention';

/**
 * Merge saved contacts with unexpired private chats, including unknown senders, and sort by most recent message.
 *
 * @param contacts - Saved contact profiles.
 * @param chats - Locally stored messages indexed by conversation identifier.
 * @param ownerId - Current account identifier to exclude from conversation rows.
 * @returns Conversation rows with preview text and timestamps; inputs are not modified.
 */
export function mergeConversations(
  contacts: any[],
  chats: Record<string, any[]>,
  ownerId: string,
) {
  const rows = new Map(
    contacts.map((contact) => [String(contact.id), contact]),
  );
  for (const [id, messages] of Object.entries(retainMessages(chats))) {
    const shouldSkipConversation =
      id.startsWith('group:') || id === ownerId || !messages.length;

    if (shouldSkipConversation) continue;
    const latest = [...messages].sort(
      (a, b) => messageTime(b) - messageTime(a),
    )[0];
    const incoming = messages.find((message) => String(message.from) === id);
    rows.set(id, {
      id,
      name: incoming?.sender?.name || `User ${id}`,
      ...rows.get(id),
      lastMessage: latest.message || (latest.image ? 'Photo' : ''),
      lastMessageAt: messageTime(latest),
    });
  }
  return [...rows.values()].sort(
    (a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0),
  );
}
