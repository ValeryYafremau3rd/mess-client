import { useEffect, useRef, useState } from 'react';
import ConfirmationModal, {
  ConfirmationOptions,
} from '@/components/confirmation-modal.component';
import useAuthStore from '@/store/account.store';

/**
 * Identify the authenticated account owning a pending confirmation.
 *
 * @param state - Current account-store snapshot.
 * @returns The account ID as text, or an empty string when unauthenticated.
 */
function accountScope(state: ReturnType<typeof useAuthStore.getState>) {
  return state.token ? String(state.account.id) : '';
}

/**
 * Manage an account-scoped confirmation dialog, serialize execution and clear requests when accounts change.
 *
 * @returns The request-opening function and the rendered modal.
 */
export default function useConfirmation() {
  const scope = useAuthStore(accountScope);
  const [request, setRequest] = useState<
    (ConfirmationOptions & { scope: string }) | null
  >(null);
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  useEffect(() => {
    setRequest(null);
    setError('');
  }, [scope]);

  /**
   * Dismiss a confirmation only when its action is not running.
   *
   * @returns No value; updates the associated state or resources.
   */
  const cancel = () => {
    if (!running.current) {
      setRequest(null);
      setError('');
    }
  };

  /**
   * Run the pending action once if its account scope is still current, displaying recoverable failures in the dialog.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const accept = async () => {
    if (!request || running.current) return;
    if (request.scope !== accountScope(useAuthStore.getState())) {
      cancel();
      return;
    }
    running.current = true;
    setPending(true);
    setError('');
    try {
      await request.onConfirm(checked);
      setRequest(null);
    } catch (reason: any) {
      setError(
        typeof reason?.response?.data?.message === 'string'
          ? reason.response.data.message
          : 'Action could not be completed. Please try again.',
      );
    } finally {
      running.current = false;
      setPending(false);
    }
  };

  return {
    /**
     * Open a confirmation request bound to the current account unless another action is running.
     *
     * @param options - Dialog text, action callback and optional destructive styling.
     * @returns No value; updates the associated state or resources.
     */
    ask: (options: ConfirmationOptions) => {
      if (!running.current) {
        setError('');
        setChecked(false);
        setRequest({ ...options, scope });
      }
    },
    modal: request ? (
      <ConfirmationModal
        title={request.title}
        message={request.message}
        confirmLabel={request.confirmLabel}
        destructive={request.destructive}
        checkboxLabel={request.checkboxLabel}
        checked={checked}
        onCheckedChange={setChecked}
        pending={pending}
        error={error}
        onCancel={cancel}
        onConfirm={() => void accept()}
      />
    ) : null,
  };
}
