import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { LoadingState, EmptyState, ErrorBanner } from '../components/StateViews';
import { COLORS } from '../theme/theme';

export default function NotificationsScreen({ navigation }) {
  const { user, setUnreadCount } = useAuth();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchNotifications = useCallback(async ({ pageNum = 1, append = false } = {}) => {
    try {
      setErrorMsg('');
      const res = await apiClient.get('/notifications', { params: { page: pageNum, limit: 20 } });
      const rows = res.data?.notifications || [];
      setItems((prev) => (append ? [...prev, ...rows] : rows));
      setPage(pageNum);
      setHasNext(Boolean(res.data?.meta?.hasNext));
      if (res.data?.unreadCount !== undefined) {
        setUnreadCount(res.data.unreadCount);
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [setUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications({ pageNum: 1, append: false });
    }, [fetchNotifications])
  );

  const handleMarkAllRead = async () => {
    try {
      await apiClient.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    }
  };

  const handleTap = async (item) => {
    if (!item.is_read) {
      try {
        await apiClient.patch(`/notifications/${item.id}/read`);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore non-critical read error
      }
    }

    if (item.complaint_id) {
      if (user?.role === 'student') {
        navigation.navigate('ComplaintDetail', { complaintId: item.complaint_id });
      } else {
        navigation.navigate('AdminTabs', {
          screen: 'Complaints',
          params: {
            screen: 'ComplaintDetailAdmin',
            params: { complaintId: item.complaint_id },
          },
        });
      }
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
        <TouchableOpacity onPress={handleMarkAllRead}>
          <Text style={styles.markAll}>Mark all read</Text>
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <ErrorBanner message={errorMsg} onRetry={() => fetchNotifications({ pageNum: 1, append: false })} />
      </View>

      {loading ? (
        <LoadingState message="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState icon="notifications-off-outline" title="No notifications yet" subtitle="Updates on your complaints will appear here." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchNotifications({ pageNum: 1, append: false }); }} tintColor={COLORS.primary} />}
          onEndReached={() => { if (hasNext && !loadingMore) { setLoadingMore(true); fetchNotifications({ pageNum: page + 1, append: true }); } }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 12 }} /> : null}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, !item.is_read && styles.cardUnread]}
              onPress={() => handleTap(item)}
              activeOpacity={0.8}
            >
              <View style={styles.rowTop}>
                <View style={styles.titleRow}>
                  {!item.is_read && <View style={styles.unreadDot} />}
                  <Text style={styles.cardTitle}>{item.title}</Text>
                </View>
                <Text style={styles.time}>{new Date(item.created_at).toLocaleDateString()}</Text>
              </View>
              <Text style={styles.message}>{item.message}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  markAll: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardUnread: { borderColor: 'rgba(99,102,241,0.45)', backgroundColor: 'rgba(99,102,241,0.08)' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginRight: 8 },
  cardTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700', flex: 1 },
  time: { color: COLORS.textMuted, fontSize: 11 },
  message: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18 },
});
