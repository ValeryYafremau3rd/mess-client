import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import useAuthStore from '@/store/account.store';
import { expireLocalAccount } from '../account-expiry';
import { API_CONFIG } from '@/config/api';

const api = axios.create({
  baseURL: API_CONFIG.rest,
});

api.interceptors.request.use(
  async (config) => {
    config.baseURL = API_CONFIG.rest;
    const authStore = await AsyncStorage.getItem('auth-storage');
    if (authStore) {
      const token = JSON.parse(authStore).state.token;
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

export default api;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const token = useAuthStore.getState().token;
    const isCurrentSessionUnauthorized =
      error.response?.status === 401 &&
      token &&
      error.config?.headers?.Authorization === `Bearer ${token}`;

    if (isCurrentSessionUnauthorized) {
      await expireLocalAccount();
    }
    return Promise.reject(error);
  },
);
