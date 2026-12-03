import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type User = {
  id: number;
  name: string;
  avatar?: string | null;
  createdAt?: string;
  expiresAt?: string;
};
interface AuthState {
  token: string;
  account: Partial<User>;
  setToken: (token: string) => void;
  setUser: (user: User) => void;
  deleteAccount: () => void;
}

const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: '',
      account: {},

      /**
       * Replace the persisted access token for the current account.
       *
       * @param token - Account JWT returned by the backend.
       * @returns No value; updates the associated state or resources.
       */
      setToken: (token: string) => set({ token }),

      /**
       * Replace the persisted current-account profile.
       *
       * @param user - User profile returned by the backend.
       * @returns No value; updates the associated state or resources.
       */
      setUser: (user: User) => set({ account: user }),

      /**
       * Clear the locally persisted account and token without calling the backend.
       *
       * @returns No value; updates the associated state or resources.
       */
      deleteAccount: () =>
        set({
          token: '',
          account: {},
        }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export default useAuthStore;
