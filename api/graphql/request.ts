import { request } from 'graphql-request';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG } from '@/config/api';

/**
 * Execute a GraphQL request against the configured endpoint using the persisted account token when available.
 *
 * @param query - GraphQL operation document.
 * @param [variables={}] - Variables supplied to the operation.
 * @returns A promise for the typed GraphQL response.
 */
export const gqlRequest = async <T>(
  query: string,
  variables = {},
): Promise<T> => {
  const authStore = await AsyncStorage.getItem('auth-storage');
  const token = authStore ? JSON.parse(authStore).state?.token : undefined;

  return request<T>(
    API_CONFIG.graphql,
    query,
    variables,
    token ? { Authorization: `Bearer ${token}` } : {},
  );
};
