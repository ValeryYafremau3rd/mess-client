import { SEARCH_USERS_QUERY } from '@/api/graphql/queries';
import { gqlRequest } from './request';

/**
 * Create a user-search query function that accepts a React Query page cursor.
 *
 * @param name - Display-name substring to search for.
 * @param [limit=10] - Maximum number of users requested per page.
 * @returns An asynchronous query function returning a user-search page.
 */
export const fetchUsersBySearch = (name: string, limit = 10) => {
  return async ({ pageParam }: { pageParam: string[] | null }) => {
    const response = await gqlRequest<any>(SEARCH_USERS_QUERY, {
      name: name,
      limit: limit,
      cursor: pageParam,
    });
    return response.searchUsers;
  };
};
