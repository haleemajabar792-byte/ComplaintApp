/**
 * Secure Session Storage (expo-secure-store on Native, AsyncStorage fallback on Web)
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

  const KEYS = {
    ACCESS_TOKEN: 'instisolve_access_token',
    REFRESH_TOKEN: 'instisolve_refresh_token',
    USER: 'instisolve_user',
  };

      async function setSecureItem(key, value) {
        if (Platform.OS === 'web') {
          await AsyncStorage.setItem(key, value);
        } else {
          await SecureStore.setItemAsync(key, value);
        }
    }

        async function getSecureItem(key) {
          if (Platform.OS === 'web') {
            return AsyncStorage.getItem(key);
          }
          return SecureStore.getItemAsync(key);
        }

        async function deleteSecureItem(key) {
          if (Platform.OS === 'web') {
            await AsyncStorage.removeItem(key);
          } else {
            await SecureStore.deleteItemAsync(key);
          }
      }

        export async function saveSession({ accessToken, refreshToken, user }) {
          if (!accessToken) throw new Error('Missing access token');
          await setSecureItem(KEYS.ACCESS_TOKEN, accessToken);
          if (refreshToken) {
            await setSecureItem(KEYS.REFRESH_TOKEN, refreshToken);
          }
          if (user) {
            await setSecureItem(KEYS.USER, JSON.stringify(user));
          }
        }

        export async function updateStoredUser(user) {
          if (user) {
            await setSecureItem(KEYS.USER, JSON.stringify(user));
          }
        }

        export async function getSession() {
          try {
    const [accessToken, refreshToken, userJson] = await Promise.all([
                getSecureItem(KEYS.ACCESS_TOKEN),
                getSecureItem(KEYS.REFRESH_TOKEN),
                getSecureItem(KEYS.USER),
              ]);
            const user = userJson ? JSON.parse(userJson) : null;
            return { accessToken, refreshToken, user };
          } catch {
            return { accessToken: null, refreshToken: null, user: null };
          }
      }

      export async function getAccessToken() {
        return getSecureItem(KEYS.ACCESS_TOKEN);
      }

      export async function getRefreshToken() {
        return getSecureItem(KEYS.REFRESH_TOKEN);
      }

      const LEGACY_CACHE_KEYS = [
        'instisolve_access_token',
        'instisolve_refresh_token',
        'instisolve_user',
        'complaints',
        'dashboard',
        'token',
        'studentId',
        'name',
        'email',
        'institute',
        'phone',
        'role',
      ];

      export async function clearSession() {
        const tasks = [
          deleteSecureItem(KEYS.ACCESS_TOKEN),
          deleteSecureItem(KEYS.REFRESH_TOKEN),
          deleteSecureItem(KEYS.USER),
          AsyncStorage.multiRemove(LEGACY_CACHE_KEYS).catch(() => {}),
        ];
        await Promise.all(tasks);
      }
