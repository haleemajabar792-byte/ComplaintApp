/**
 * Environment-Driven API Base URL
 * Reads ONLY process.env.EXPO_PUBLIC_API_URL (inlined by Expo SDK 54 CLI).
 * Supports both `http://<IP>:5000` and `http://<IP>:5000/api/v1`.
 */
function normalizeBaseUrls() {
  const raw = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  if (!raw) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(
        '[API] EXPO_PUBLIC_API_URL is not set in frontend/.env. Set EXPO_PUBLIC_API_URL=http://<LAPTOP_LAN_IP>:5000/api/v1 and restart with `npx expo start -c`.'
      );
    }
    return { originUrl: '', baseUrl: '/api/v1', configured: false };
  }

  if (raw.endsWith('/api/v1')) {
    return {
      originUrl: raw.slice(0, -'/api/v1'.length),
      baseUrl: raw,
      configured: true,
    };
  }

  return {
    originUrl: raw,
    baseUrl: `${raw}/api/v1`,
    configured: true,
  };
}

const { originUrl, baseUrl, configured } = normalizeBaseUrls();

export const API_URL = originUrl;
export const API_BASE_URL = baseUrl;
export const IS_CONFIGURED = configured;
