import { useSyncExternalStore } from 'react';
import useAuthStore from '@/store/account.store';

/**
 * Subscribe to completion of persisted account-store hydration.
 *
 * @param listener - Callback notified after account storage finishes hydrating.
 * @returns A function that removes the hydration listener.
 */
const subscribe = (listener: () => void) =>
  useAuthStore.persist.onFinishHydration(listener);

/**
 * Combine persisted-account hydration with the presence of an authenticated account.
 *
 * @returns Flags indicating whether storage is hydrated and an account is available.
 */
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
