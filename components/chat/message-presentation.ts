import type { MessageImage } from '@/api/files/image-crypto';
import { messageTime } from '@/api/websocket/message-retention';

export interface ChatMessage {
  id: string;
  from: string | number;
  to?: string | number;
  groupId?: string;
  sender: { name?: string };
  message?: string;
  image?: MessageImage;
  createdAt?: string;
  localTimestamp?: number;
}

/**
 * Resolve a usable message date without displaying an invented timestamp.
 * @param message - Message with server or local receipt time.
 * @returns The creation date, or undefined when no valid timestamp is available.
 */
export function messageDate(message: ChatMessage): Date | undefined {
  const timestamp = messageTime(message);
  const date = new Date(timestamp);
  const hasValidTimestamp = timestamp > 0 && Number.isFinite(date.getTime());

  return hasValidTimestamp ? date : undefined;
}

/**
 * Label a calendar day using the device's local timezone.
 * @param date - Day represented by the separator.
 * @param now - Current local date, injectable for deterministic rendering tests.
 * @returns Today, Yesterday, or a localized calendar date.
 */
export function messageDayLabel(date: Date, now = new Date()): string {
  if (date.toDateString() === now.toDateString()) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}
