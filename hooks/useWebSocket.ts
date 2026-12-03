import {
  disconnectChatSocket,
  initChatSocket,
  socket,
} from '@/api/websocket/client';
import { heartbeatAccount } from '@/api/rest/users.api';
import { expireLocalAccount } from '@/api/account-expiry';
import useAuthStore from '@/store/account.store';
import { AppState } from 'react-native';
import { useEffect } from 'react';

export default function useWebSocket() {
  const hasAccount = useAuthStore((state) => Boolean(state.token));
  useEffect(() => {
    if (!hasAccount) {
      disconnectChatSocket();
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const armExpiry = (expiresAt: string) => {
      const remaining = Date.parse(expiresAt) - Date.now();
      if (!Number.isFinite(remaining)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(
        () => void expireLocalAccount(),
        Math.max(0, remaining),
      );
    };
    let checking = false;
    let nextSocketRefresh = 0;
    const check = async () => {
      if (checking || AppState.currentState !== 'active') return;
      checking = true;
      try {
        const token = useAuthStore.getState().token;
        const { user: account, access_token } = await heartbeatAccount();
        if (stopped || useAuthStore.getState().token !== token) return;
        useAuthStore.getState().setUser(account);
        armExpiry(account.expiresAt);
        useAuthStore.getState().setToken(access_token);
        if (!socket?.active || Date.now() >= nextSocketRefresh) {
          initChatSocket(access_token);
          nextSocketRefresh = Date.now() + 43200000;
        }
      } catch {
        // Retry temporary network failures; authentication failures clear the account.
      } finally {
        checking = false;
      }
    };
    void check();
    const heartbeat = setInterval(() => void check(), 30000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      clearInterval(heartbeat);
      subscription.remove();
      disconnectChatSocket();
    };
  }, [hasAccount]);
}
