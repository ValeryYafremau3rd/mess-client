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

      setToken: (token: string) => set({ token }),

      setUser: (user: User) => set({ account: user }),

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
