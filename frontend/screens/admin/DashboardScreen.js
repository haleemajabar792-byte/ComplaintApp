import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../../components/Badges';
import { LoadingState, ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

function StatCard({ label, value, icon, color }) {
  return (
    <View style={[styles.card, { borderColor: color + '33' }]}>
      <View style={[styles.cardIcon, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.cardValue}>{value ?? '—'}</Text>
      <Text style={styles.cardLabel}>{label}</Text>
    </View>
  );
}

export default function DashboardScreen({ navigation }) {
  const { user, unreadCount, refreshUnreadCount } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [statsRes, compRes] = await Promise.all([
        apiClient.get('/admin/dashboard/stats'),
        apiClient.get('/admin/complaints', { params: { limit: 5, page: 1, sort: 'queue' } }),
        refreshUnreadCount(),
      ]);
      setStats(statsRes.data?.stats || statsRes.data);
      setRecent(compRes.data?.complaints || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading admin dashboard..." color={COLORS.adminAccent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={COLORS.adminAccent} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.name}>{user?.name || 'Admin'}</Text>
            <View style={styles.roleBadge}>
              <Ionicons name="shield-checkmark-outline" size={12} color={COLORS.adminAccent} />
              <Text style={styles.roleBadgeText}>{(user?.role || 'admin').replace('_', ' ').toUpperCase()}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('AdminNotifications')}>
              <Ionicons name="notifications-outline" size={20} color={COLORS.textPrimary} />
              {unreadCount > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('AdminSettings')}>
              <Ionicons name="settings-outline" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <ErrorBanner message={errorMsg} onRetry={fetchData} />

        <Text style={styles.sectionTitle}>Overview</Text>
        <View style={styles.cardGrid}>
          <StatCard label="Total Complaints" value={stats?.total} icon="layers-outline" color={COLORS.primary} />
          <StatCard label="Open / Pending" value={(stats?.submitted || 0) + (stats?.pending || 0) + (stats?.reopened || 0)} icon="time-outline" color={COLORS.warning} />
          <StatCard label="In Progress / Fwd" value={(stats?.inProgress || 0) + (stats?.forwarded || 0)} icon="git-branch-outline" color={COLORS.info} />
          <StatCard label="Resolved / Closed" value={(stats?.resolved || 0) + (stats?.closed || 0)} icon="checkmark-circle-outline" color={COLORS.success} />
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats?.resolutionRate ?? 0}%</Text>
            <Text style={styles.kpiLbl}>Resolution Rate</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats?.avgResolutionHours ?? 0}h</Text>
            <Text style={styles.kpiLbl}>Avg Resolution</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiVal}>{stats?.averageRating ?? 0} ★</Text>
            <Text style={styles.kpiLbl}>Satisfaction</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Quick Navigation</Text>
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Complaints')}>
            <Ionicons name="list-outline" size={20} color={COLORS.primary} />
            <Text style={styles.actionText}>Queue</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Assign')}>
            <Ionicons name="git-branch-outline" size={20} color={COLORS.adminAccent} />
            <Text style={styles.actionText}>Route</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Departments')}>
            <Ionicons name="business-outline" size={20} color={COLORS.info} />
            <Text style={styles.actionText}>Depts</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => navigation.navigate('Reports')}>
            <Ionicons name="bar-chart-outline" size={20} color={COLORS.success} />
            <Text style={styles.actionText}>Reports</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Priority Queue (FIFO)</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Complaints')}>
            <Text style={styles.seeAll}>Open Queue</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.recentBox}>
          {recent.length === 0 ? (
            <Text style={styles.empty}>No complaints in queue.</Text>
          ) : (
            recent.map((item, i) => (
              <React.Fragment key={item.id}>
                <TouchableOpacity
                  style={styles.recentRow}
                  onPress={() =>
                    navigation.navigate('Complaints', {
                      screen: 'ComplaintDetailAdmin',
                      params: { complaintId: item.id, complaint: item },
                    })
                  }
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <Text style={styles.ticket}>{item.ticketNumber}</Text>
                      <PriorityBadge priority={item.priority} />
                    </View>
                    <Text style={styles.recentTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.recentMeta}>{item.categoryName} • {item.studentName}</Text>
                  </View>
                  <StatusBadge status={item.status} compact />
                </TouchableOpacity>
                {i < recent.length - 1 && <View style={styles.rowDivider} />}
              </React.Fragment>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 16, marginBottom: 18 },
  greeting: { fontSize: 13, color: COLORS.textSecondary },
  name: { fontSize: 22, color: COLORS.textPrimary, fontWeight: '800', marginTop: 2 },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 6,
  },
  roleBadgeText: { color: COLORS.adminAccent, fontSize: 10, fontWeight: '700' },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.danger,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  seeAll: { fontSize: 13, color: COLORS.adminAccent, fontWeight: '600', marginBottom: 10 },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  card: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  cardIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  cardValue: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  cardLabel: { fontSize: 12, color: COLORS.textSecondary },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  kpiVal: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '800' },
  kpiLbl: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 8, marginBottom: 22 },
  actionBtn: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 5,
  },
  actionText: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  recentBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    overflow: 'hidden',
  },
  recentRow: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  ticket: { fontSize: 11, fontWeight: '800', color: COLORS.adminAccent },
  recentTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  recentMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  rowDivider: { height: 1, backgroundColor: COLORS.border },
  empty: { color: COLORS.textMuted, fontSize: 13, padding: 18, textAlign: 'center' },
});
