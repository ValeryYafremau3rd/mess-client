import { fetchUsersBySearch } from '@/api/graphql/search.api';
import { QUERY_KEYS } from '@/api/query-keys.constants';
import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';

/**
 * Debounce display-name input for one second and paginate matching users through GraphQL.
 *
 * @returns Flattened search results, search input controls and pagination/loading state.
 */
export default function useSearchUsers() {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedTerm, setDebouncedTerm] = useState('');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedTerm(searchTerm.trim());
    }, 1000);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: [QUERY_KEYS.GRAPHQL.USERS, debouncedTerm],
    queryFn: fetchUsersBySearch(debouncedTerm),
    initialPageParam: null as string[] | null,
    enabled: debouncedTerm.trim().length > 0,
    getNextPageParam: (lastPage) => lastPage?.nextCursor,
    staleTime: 1000,
    gcTime: 1000 * 60 * 5,
  });

  const flattenedData =
    data && Array.isArray(data.pages)
      ? data.pages.flatMap((page) => page?.data ?? [])
      : [];

  return {
    data: flattenedData,
    setQuery: setSearchTerm,
    query: searchTerm,
    isLoading:
      searchTerm.trim().length > 0 &&
      (isLoading || searchTerm.trim() !== debouncedTerm),
    isError: searchTerm.trim() === debouncedTerm && isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  };
}
