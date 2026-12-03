export const MESSAGE_TTL_MS = 60 * 60 * 1000;

export function messageTime(message: any): number {
  const createdAt = Date.parse(message.createdAt);
  return Number.isFinite(createdAt)
    ? createdAt
    : Number(message.localTimestamp || 0);
}

export function retainMessages(chats: Record<string, any[]>, now = Date.now()) {
  return Object.fromEntries(
    Object.entries(chats)
      .map(
        ([id, messages]) =>
          [
            id,
            messages.filter(
              (message) =>
                messageTime(message) > now - MESSAGE_TTL_MS &&
                (message.expiresAt === undefined ||
                  Date.parse(message.expiresAt) > now),
            ),
          ] as const,
      )
      .filter(([, messages]) => messages.length > 0),
  );
}
