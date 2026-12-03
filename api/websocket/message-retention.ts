export const MESSAGE_TTL_MS = 60 * 60 * 1000;

/**
 * Read a message creation timestamp, falling back to its local receipt timestamp.
 *
 * @param message - Message containing server and optional local timestamps.
 * @returns The timestamp in milliseconds, or zero when neither source is usable.
 */
export function messageTime(message: any): number {
  const createdAt = Date.parse(message.createdAt);
  return Number.isFinite(createdAt)
    ? createdAt
    : Number(message.localTimestamp || 0);
}

/**
 * Filter expired messages and remove empty conversations without mutating the input.
 *
 * @param chats - Messages indexed by conversation identifier.
 * @param [now=Date.now()] - Current time in milliseconds since the Unix epoch.
 * @returns A chat map containing only messages inside the retention window.
 */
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
