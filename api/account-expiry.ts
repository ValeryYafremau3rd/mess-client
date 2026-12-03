import AsyncStorage from '@react-native-async-storage/async-storage';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import { queryClient } from './query-client';

let expiring: Promise<void> | undefined;
/**
 * Clear the current account, chats, query cache and account-scoped Signal data. Concurrent callers share the same cleanup operation.
 *
 * @returns A promise that resolves after the operation completes.
 */
export function expireLocalAccount() {
  if (expiring) return expiring;
  expiring = (async () => {
    const ownerId = useAuthStore.getState().account.id;
    useAuthStore.getState().deleteAccount();
    useMessageStore.getState().deleteAll();
    queryClient.clear();
    const keys = await AsyncStorage.getAllKeys();
    const legacyOwner = await AsyncStorage.getItem('signal:legacy-owner');
    const remove = keys.filter(
      (key) =>
        key.startsWith(`signal:${ownerId}:`) ||
        (legacyOwner === String(ownerId) &&
          /^(libsignal_|prekey_|signed_prekey_|session_|identity_key_|signal:legacy-owner$)/.test(
            key,
          )),
    );
    await Promise.all(
      [...remove, 'OFFLINE_CHATS'].map((key) => AsyncStorage.removeItem(key)),
    );
  })().finally(() => {
    expiring = undefined;
  });
  return expiring;
}
