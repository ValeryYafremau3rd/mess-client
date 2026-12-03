import { messageTime, retainMessages } from './message-retention';

export function mergeConversations(
  contacts: any[],
  chats: Record<string, any[]>,
  ownerId: string,
) {
  const rows = new Map(
    contacts.map((contact) => [String(contact.id), contact]),
  );
  for (const [id, messages] of Object.entries(retainMessages(chats))) {
    if (id.startsWith('group:') || id === ownerId || !messages.length) continue;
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
