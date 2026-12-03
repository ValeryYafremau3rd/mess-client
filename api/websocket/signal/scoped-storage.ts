import AsyncStorage from '@react-native-async-storage/async-storage';
import useAuthStore from '@/store/account.store';

// Assign legacy keys to the first existing account; new accounts get separate keys.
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
  async getItem(key: string) {
    const { scoped, legacy } = await keys(key);
    const current = await AsyncStorage.getItem(scoped);
    return current ?? (legacy ? AsyncStorage.getItem(key) : null);
  },
  async setItem(key: string, value: string) {
    const { scoped } = await keys(key);
    return AsyncStorage.setItem(scoped, value);
  },
  async removeItem(key: string) {
    const { scoped, legacy } = await keys(key);
    await AsyncStorage.removeItem(scoped);
    if (legacy) await AsyncStorage.removeItem(key);
  },
};
