import { useSyncExternalStore } from 'react';
import useAuthStore from '@/store/account.store';

const subscribe = (listener: () => void) =>
  useAuthStore.persist.onFinishHydration(listener);

export default function useAccountAccess() {
  const hasAccount = useAuthStore((state) =>
    Boolean(state.token && state.account.id),
  );
  const hydrated = useSyncExternalStore(
    subscribe,
    useAuthStore.persist.hasHydrated,
    () => false,
  );
  return { hasAccount, hydrated };
}
