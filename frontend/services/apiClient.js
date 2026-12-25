/**
 * Centralized Axios API Client with JWT Attach and single-shot 401 Auto-Logout
 */
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import {
  clearSession,
  getAccessToken,
} from '../utils/auth';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

let unauthorizedHandler = null;
let isHandlingUnauthorized = false;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function clearAuthHeader() {
  if (apiClient.defaults?.headers?.common) {
    delete apiClient.defaults.headers.common.Authorization;
  }
  if (apiClient.defaults?.headers) {
    delete apiClient.defaults.headers.Authorization;
  }
}

export function resetUnauthorizedGuard() {
  isHandlingUnauthorized = false;
}

apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      const fullUrl = `${config.baseURL || ''}${config.url || ''}`;
      console.log(`[API] ${(config.method || 'GET').toUpperCase()} ${fullUrl}`);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/admin/login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh');

    if (status === 401 && originalRequest && !isAuthEndpoint) {
      if (!isHandlingUnauthorized) {
        isHandlingUnauthorized = true;
        clearAuthHeader();
        await clearSession();
        if (unauthorizedHandler) {
          await unauthorizedHandler();
        }
      }
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const targetUrl = error.config ? `${error.config.baseURL || ''}${error.config.url || ''}` : API_BASE_URL;

  if (error.response) {
    const status = error.response.status;
    const serverMsg = error.response.data?.message;
    return serverMsg ? `${serverMsg} (HTTP ${status})` : `Server error (HTTP ${status}) at ${targetUrl}.`;
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || /timeout/i.test(error.message || '')) {
    return `Request timed out after 15s calling ${targetUrl}. Check that the backend is running and port 5000 is allowed in Windows Firewall.`;
  }

  if (error.message === 'Network Error' || error.code === 'ERR_NETWORK' || !error.response) {
    return `No response from server (${targetUrl}). Ensure phone & laptop are on the same Wi-Fi, EXPO_PUBLIC_API_URL matches ipconfig, and Windows Firewall allows TCP 5000.`;
  }

  return error.message || fallback;
}

export default apiClient;
