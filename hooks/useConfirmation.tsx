import { useEffect, useRef, useState } from 'react';
import ConfirmationModal, {
  ConfirmationOptions,
} from '@/components/confirmation-modal.component';
import useAuthStore from '@/store/account.store';

function accountScope(state: ReturnType<typeof useAuthStore.getState>) {
  return state.token ? String(state.account.id) : '';
}

export default function useConfirmation() {
  const scope = useAuthStore(accountScope);
  const [request, setRequest] = useState<
    (ConfirmationOptions & { scope: string }) | null
  >(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  useEffect(() => {
    setRequest(null);
    setError('');
  }, [scope]);
  const cancel = () => {
    if (!running.current) {
      setRequest(null);
      setError('');
    }
  };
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
      await request.onConfirm();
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
    ask: (options: ConfirmationOptions) => {
      if (!running.current) {
        setError('');
        setRequest({ ...options, scope });
      }
    },
    modal: request ? (
      <ConfirmationModal
        title={request.title}
        message={request.message}
        confirmLabel={request.confirmLabel}
        destructive={request.destructive}
        pending={pending}
        error={error}
        onCancel={cancel}
        onConfirm={() => void accept()}
      />
    ) : null,
  };
}
