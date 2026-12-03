import AsyncStorage from '@react-native-async-storage/async-storage';
import useAuthStore from '@/store/account.store';

// Assign legacy keys to the first existing account; new accounts get separate keys.
/**
 * Resolve the current account storage namespace and lazily assign legacy encryption data to its first owner.
 *
 * @param key - Logical Signal storage key without an account prefix.
 * @returns The scoped storage key and whether legacy fallback is allowed.
 */
async function keys(key: string) {
  const userId = useAuthStore.getState().account?.id;
  if (!userId) throw new Error('An account is required for encryption storage');
  let legacyOwner = await AsyncStorage.getItem('signal:legacy-owner');
  if (!legacyOwner && (await AsyncStorage.getItem('libsignal_identity_key'))) {
    legacyOwner = String(userId);
    await AsyncStorage.setItem('signal:legacy-owner', legacyOwner);
  }
  return {
    scoped: `signal:${userId}:${key}`,
    legacy: legacyOwner === String(userId),
  };
}

export const signalStorage = {
  /**
   * Read account-scoped encryption data, falling back only to legacy data assigned to this account.
   *
   * @param key - Logical encryption storage key.
   * @returns The stored string, or null when absent.
   */
  async getItem(key: string) {
    const { scoped, legacy } = await keys(key);
    const current = await AsyncStorage.getItem(scoped);
    return current ?? (legacy ? AsyncStorage.getItem(key) : null);
  },
  /**
   * Persist encryption data under the current account namespace.
   *
   * @param key - Logical encryption storage key.
   * @param value - Serialized value to persist.
   * @returns A promise that resolves after the operation completes.
   */
  async setItem(key: string, value: string) {
    const { scoped } = await keys(key);
    return AsyncStorage.setItem(scoped, value);
  },
  /**
   * Remove an account-scoped encryption entry and its legacy counterpart when owned by the same account.
   *
   * @param key - Logical encryption storage key.
   * @returns A promise that resolves after the operation completes.
   */
  async removeItem(key: string) {
    const { scoped, legacy } = await keys(key);
    await AsyncStorage.removeItem(scoped);
    if (legacy) await AsyncStorage.removeItem(key);
  },
};
