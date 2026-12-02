/**
 * Centralized Axios API Client with JWT Attach, Refresh Token Rotation, and 401 Auto-Logout
 */
import axios from 'axios';
import { API_BASE_URL, API_URL } from '../config/api';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from '../utils/auth';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    Accept: 'application/json',
  },
});

let unauthorizedHandler = null;
let isRefreshing = false;
let refreshSubscribers = [];

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

function subscribeTokenRefresh(cb) {
  refreshSubscribers.push(cb);
}

function onTokenRefreshed(newToken, err = null) {
  refreshSubscribers.forEach((cb) => cb(newToken, err));
  refreshSubscribers = [];
}

apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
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

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh((newToken, refreshErr) => {
            if (refreshErr || !newToken) {
              reject(refreshErr || error);
              return;
            }
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            resolve(apiClient(originalRequest));
          });
        });
      }

      isRefreshing = true;
      try {
        const storedRefresh = await getRefreshToken();
        if (!storedRefresh) {
          throw new Error('No refresh token available');
        }

        const res = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken: storedRefresh },
          { timeout: 10000 }
        );

        const newAccess = res.data?.accessToken || res.data?.token;
        const newRefresh = res.data?.refreshToken;
        const user = res.data?.user;

        if (!newAccess) throw new Error('Refresh response missing token');

        await saveSession({
          accessToken: newAccess,
          refreshToken: newRefresh || storedRefresh,
          user,
        });

        onTokenRefreshed(newAccess, null);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        onTokenRefreshed(null, refreshError);
        await clearSession();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.response?.data?.message) return error.response.data.message;
  if (error.message === 'Network Error' || error.code === 'ERR_NETWORK' || error.code === 'ECONNABORTED') {
    return `Unable to reach server (${API_URL}). Check your internet/Wi-Fi connection and EXPO_PUBLIC_API_URL.`;
  }
  return error.message || fallback;
}

export default apiClient;
