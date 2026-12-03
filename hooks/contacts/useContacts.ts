import { QUERY_KEYS } from '@/api/query-keys.constants';
import { fetchMyContacts } from '@/api/rest/users.api';
import { useQuery } from '@tanstack/react-query';
import useAuthStore from '@/store/account.store';

/**
 * Query the current account contacts using an account-scoped cache key.
 *
 * @returns Contact data and loading/error state.
 */
export default function useContacts() {
  const ownerId = useAuthStore((state) => state.account.id);
  const { data, isLoading, isError } = useQuery({
    queryKey: [QUERY_KEYS.REST.CONTACTS, ownerId],
    queryFn: fetchMyContacts,
    enabled: Boolean(ownerId),
  });

  return {
    data,
    isLoading,
    isError,
  };
}
