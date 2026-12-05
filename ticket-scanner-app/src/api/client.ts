import axios from 'axios';
import { API_BASE_URL, API_TIMEOUT_MS } from '../constants/config';
import { secureStorage } from '../storage/secureStorage';

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorizedCallback = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await secureStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url ?? '';
    const isAuthRequest = url.includes('/api/auth/login');

    if (status === 401 && !isAuthRequest) {
      await secureStorage.clearSession();
      onUnauthorizedCallback?.();
    }

    return Promise.reject(error);
  }
);
