import { Platform } from 'react-native';

/**
 * Environment-Driven API Base URL
 * Uses EXPO_PUBLIC_API_URL from `.env` (inlined by Expo SDK 54 CLI).
 */
function resolveApiUrl() {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:5000`;
  }

  // Fallback notice for local emulator only if EXPO_PUBLIC_API_URL is omitted
  return Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
}

export const API_URL = resolveApiUrl();
export const API_BASE_URL = `${API_URL}/api/v1`;
export const IS_CONFIGURED = Boolean(process.env.EXPO_PUBLIC_API_URL);
