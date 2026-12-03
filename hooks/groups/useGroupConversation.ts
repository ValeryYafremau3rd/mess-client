import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import {
  deleteGroup,
  fetchGroup,
  leaveGroup,
  retrieveGroupMessages,
  sendGroupMessage,
} from '@/api/groups';
import { socket } from '@/api/websocket/client';
import { messageTime, MESSAGE_TTL_MS } from '@/api/websocket/message-retention';
import type { ImagePickerAsset } from 'expo-image-picker';

const EMPTY: any[] = [];

/**
 * Manage encrypted group history and lifecycle actions.
 * @param id - Selected conversation identifier.
 * @returns Conversation data and actions consumed by its screen.
 */
export default function useGroupConversation(id: string) {
  const userId = useAuthStore((state) => state.account.id);
  const stored = useMessageStore(
    (state) => state.chats[`group:${id}`] || EMPTY,
  );
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  const group = useQuery({
    queryKey: ['group', id, userId],
    queryFn: () => fetchGroup(id),
    meta: { persist: false },
    refetchInterval: 15000,
  });

  useEffect(() => {
    let active = true,
      loading = false;

    /**
     * Fetch and replay group history only while connected and no replay is already running.
     *
     * @returns A promise that resolves after the operation completes.
     */
    const retrieve = async () => {
      if (loading || !socket?.connected) return;
      loading = true;
      try {
        await retrieveGroupMessages(id);
      } catch {
        if (active)
          setError('Group messages could not be loaded. Please try again.');
      } finally {
        loading = false;
      }
    };

    void retrieve();
    const timer = setInterval(() => {
      setNow(Date.now());
      void retrieve();
    }, 15000);
    const expiryTimer = setInterval(() => setNow(Date.now()), 1000);

    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(expiryTimer);
    };
  }, [id, userId]);

  const remove = useMutation({
    mutationFn: () => deleteGroup(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.replace('/groups');
    },
    onError: () =>
      setError('Group could not be deleted. Only the owner can delete it.'),
  });

  const leave = useMutation({
    mutationFn: () => leaveGroup(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['group', id] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
      router.replace('/groups');
    },
    onError: () => setError('Group could not be left. Please try again.'),
  });

  /**
   * Send an encrypted group message and surface its specific rejection reason without discarding the composer draft.
   *
   * @param text - Group message text or image caption.
   * @param [image] - Optional selected image.
   * @returns A promise that resolves after the operation completes.
   */
  const send = async (text: string, image?: ImagePickerAsset) => {
    setError('');
    try {
      await sendGroupMessage(id, text, image);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Message could not be sent. Please try again.',
      );
      throw reason;
    }
  };

  const status = (group.error as any)?.response?.status;

  const isUnavailable = status === 403 || status === 404;

  /** Refresh group details and the group list after an invitation succeeds. */
  const refreshMembers = () => {
    void queryClient.invalidateQueries({ queryKey: ['group', id] });
    void queryClient.invalidateQueries({ queryKey: ['groups'] });
  };

  const messages = stored.filter(
    (message) =>
      messageTime(message) > now - MESSAGE_TTL_MS &&
      (!message.expiresAt || Date.parse(message.expiresAt) > now),
  );

  return {
    group,
    messages,
    error,
    remove,
    leave,
    send,
    refreshMembers,
    isUnavailable,
  };
}
