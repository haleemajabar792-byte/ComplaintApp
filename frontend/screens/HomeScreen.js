import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { LoadingState, ErrorBanner } from '../components/StateViews';
import { COLORS } from '../theme/theme';

function StatCard({ label, value, icon, color, bg }) {
  return (
    <View style={[styles.statCard, { borderColor: color + '33' }]}>
      <View style={[styles.statIconBg, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.statNumber, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const { user, unreadCount, refreshUnreadCount } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [compRes] = await Promise.all([
        apiClient.get('/complaints/my-complaints', { params: { limit: 50, page: 1 } }),
        refreshUnreadCount(),
      ]);

      const list = compRes.data?.complaints || [];
      setComplaints(list);

      const pending = list.filter((c) => ['Submitted', 'Pending', 'Reopened'].includes(c.status)).length;
      const inProgress = list.filter((c) => ['In Progress', 'Forwarded to Department'].includes(c.status)).length;
      const resolved = list.filter((c) => ['Resolved', 'Closed'].includes(c.status)).length;
      setStats({
        total: compRes.data?.meta?.total ?? list.length,
        pending,
        inProgress,
        resolved,
      });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load dashboard data.'));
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

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading your dashboard..." />
      </SafeAreaView>
    );
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || 'Student').split(' ')[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <View style={styles.headerArea}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{greeting}, {firstName}!</Text>
            {!!user?.institute && <Text style={styles.instituteName}>{user.institute}</Text>}
            {!!user?.rollNumber && <Text style={styles.rollText}>Roll No: {user.rollNumber}</Text>}
          </View>
          <TouchableOpacity style={styles.bellBtn} onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={22} color={COLORS.textPrimary} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <ErrorBanner message={errorMsg} onRetry={fetchData} />

        <Text style={styles.sectionLabel}>Your Complaints Overview</Text>
        <View style={styles.statsGrid}>
          <StatCard label="Total" value={stats.total} icon="layers-outline" color={COLORS.primary} bg={COLORS.primarySoft} />
          <StatCard label="Pending / Open" value={stats.pending} icon="time-outline" color={COLORS.warning} bg={COLORS.warningSoft} />
          <StatCard label="In Progress" value={stats.inProgress} icon="hourglass-outline" color={COLORS.info} bg={COLORS.infoSoft} />
          <StatCard label="Resolved / Closed" value={stats.resolved} icon="checkmark-circle-outline" color={COLORS.success} bg={COLORS.successSoft} />
        </View>

        <Text style={styles.sectionLabel}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Submit')} activeOpacity={0.8}>
            <View style={[styles.actionIcon, { backgroundColor: COLORS.primarySoft }]}>
              <Ionicons name="add-circle-outline" size={24} color={COLORS.primary} />
            </View>
            <Text style={styles.actionLabel}>New Complaint</Text>
            <Text style={styles.actionSub}>Attach files & submit</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('MyComplaints')} activeOpacity={0.8}>
            <View style={[styles.actionIcon, { backgroundColor: COLORS.infoSoft }]}>
              <Ionicons name="document-text-outline" size={24} color={COLORS.info} />
            </View>
            <Text style={styles.actionLabel}>My Complaints</Text>
            <Text style={styles.actionSub}>Filter & track history</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.recentHeader}>
          <Text style={styles.sectionLabel}>Recent Complaints</Text>
          <TouchableOpacity onPress={() => navigation.navigate('MyComplaints')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {complaints.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="document-outline" size={32} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No complaints submitted yet.</Text>
          </View>
        ) : (
          complaints.slice(0, 4).map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.recentCard}
              onPress={() => navigation.navigate('ComplaintDetail', { complaintId: item.id, complaint: item })}
              activeOpacity={0.8}
            >
              <View style={styles.recentTop}>
                <Text style={styles.ticketNum}>{item.ticketNumber}</Text>
                <StatusBadge status={item.status} compact />
              </View>
              <Text style={styles.recentTitle} numberOfLines={1}>{item.title}</Text>
              <View style={styles.recentBottom}>
                <Text style={styles.recentMeta}>{item.categoryName} • {new Date(item.submittedAt).toLocaleDateString()}</Text>
                <PriorityBadge priority={item.priority} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingHorizontal: 20, paddingBottom: 28 },
  headerArea: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 18, paddingBottom: 20 },
  greeting: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  instituteName: { fontSize: 13, color: COLORS.primary, fontWeight: '600', marginTop: 3 },
  rollText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 22, marginHorizontal: -5 },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    margin: '1%',
    borderWidth: 1,
  },
  statIconBg: { width: 38, height: 38, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  statNumber: { fontSize: 26, fontWeight: '800', marginBottom: 2 },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', marginBottom: 22, marginHorizontal: -5 },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    margin: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  actionLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 3 },
  actionSub: { fontSize: 12, color: COLORS.textMuted },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  seeAll: { color: COLORS.primary, fontSize: 13, fontWeight: '600', marginBottom: 10 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13, marginTop: 8 },
  recentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recentTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  ticketNum: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  recentTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 8 },
  recentBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recentMeta: { fontSize: 11, color: COLORS.textMuted },
});
