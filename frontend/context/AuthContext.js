/**
 * Global Authentication & Notifications Context
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient, {
  clearAuthHeader,
  resetUnauthorizedGuard,
  setUnauthorizedHandler,
} from '../services/apiClient';
import {
  clearSession,
  getSession,
  saveSession,
  updateStoredUser,
} from '../utils/auth';
import {
  configureNotificationHandler,
  registerForPushNotificationsAsync,
  triggerLocalNotification,
} from '../utils/notifications';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const handleForceLogout = useCallback(async () => {
    clearAuthHeader();
    await clearSession();
    setUser(null);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    configureNotificationHandler();
    setUnauthorizedHandler(handleForceLogout);

    (async () => {
      try {
        const session = await getSession();
        if (session.accessToken && session.user) {
          setUser(session.user);
          // Validate & refresh profile quietly
          try {
            const res = await apiClient.get('/auth/profile');
            if (res.data?.user) {
              setUser(res.data.user);
              await updateStoredUser(res.data.user);
            }
          } catch {
            // Interceptor handles 401; network offline preserves local user state temporarily
          }
        }
      } finally {
        setIsBootstrapping(false);
      }
    })();
  }, [handleForceLogout]);

  const syncPushToken = useCallback(async () => {
    const pushToken = await registerForPushNotificationsAsync();
    if (pushToken) {
      try {
        await apiClient.post('/notifications/push-token', { pushToken });
      } catch {
        // Non-blocking
      }
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiClient.get('/notifications', { params: { limit: 1 } });
      const count = res.data?.unreadCount ?? 0;
      setUnreadCount((prev) => {
        if (count > prev && prev >= 0 && res.data?.notifications?.[0]) {
          const latest = res.data.notifications[0];
          if (!latest.is_read) {
            triggerLocalNotification(latest.title, latest.message);
          }
        }
        return count;
      });
    } catch {
      // Ignore offline errors for badge poll
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      syncPushToken();
      refreshUnreadCount();
    }
  }, [user?.id]);

  const loginStudent = useCallback(async (username, password) => {
    const res = await apiClient.post('/auth/login', {
      username: String(username || '').trim().toLowerCase(),
      password,
      portal: 'student',
    });
    const accessToken = res.data?.accessToken || res.data?.token || res.data?.data?.accessToken || res.data?.data?.token;
    const userData = res.data?.user || res.data?.data?.user;
    await saveSession({ accessToken, user: userData });
    resetUnauthorizedGuard();
    setUser(userData);
    return userData;
  }, []);

  const loginAdmin = useCallback(async (username, password) => {
    const res = await apiClient.post('/admin/login', {
      username: String(username || '').trim().toLowerCase(),
      password,
    });
    const accessToken = res.data?.accessToken || res.data?.token || res.data?.data?.accessToken || res.data?.data?.token;
    const userData = res.data?.user || res.data?.data?.user;
    await saveSession({ accessToken, user: userData });
    resetUnauthorizedGuard();
    setUser(userData);
    return userData;
  }, []);

  const registerStudent = useCallback(async (payload) => {
    const res = await apiClient.post('/auth/register', payload);
    const accessToken = res.data?.accessToken || res.data?.token || res.data?.data?.accessToken || res.data?.data?.token;
    const userData = res.data?.user || res.data?.data?.user;
    await saveSession({ accessToken, user: userData });
    resetUnauthorizedGuard();
    setUser(userData);
    return { user: userData };
  }, []);

  const registerWithInvite = useCallback(async (payload) => {
    const res = await apiClient.post('/auth/register-invite', payload);
    const { accessToken, refreshToken, user: userData } = res.data;
    await saveSession({ accessToken, refreshToken, user: userData });
    setUser(userData);
    return userData;
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await apiClient.get('/auth/profile');
    if (res.data?.user) {
      setUser(res.data.user);
      await updateStoredUser(res.data.user);
      return res.data.user;
    }
    return user;
  }, [user]);

  const logout = useCallback(async () => {
    try {
      const session = await getSession();
      if (session.accessToken) {
        await apiClient.post('/auth/logout', {});
      }
    } catch {
      // Always clear local session even when offline
    } finally {
      clearAuthHeader();
      await clearSession();
      setUser(null);
      setUnreadCount(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated: Boolean(user),
        isBootstrapping,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        loginStudent,
        loginAdmin,
        registerStudent,
        registerWithInvite,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
