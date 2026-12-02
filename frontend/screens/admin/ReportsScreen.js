import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { LoadingState, ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

export default function ReportsScreen() {
  const [data, setData] = useState(null);
  const [recentFeedbacks, setRecentFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchReports = useCallback(async () => {
    try {
      setErrorMsg('');
      const [statsRes, allFbRes] = await Promise.all([
        apiClient.get('/admin/dashboard/stats'),
        apiClient.get('/feedback/all', { params: { limit: 5 } }).catch(() => ({ data: {} })),
      ]);
      setData(statsRes.data?.stats || statsRes.data);
      setRecentFeedbacks(allFbRes.data?.feedbacks || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load analytics reports.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchReports();
    }, [fetchReports])
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Generating reports..." color={COLORS.adminAccent} />
      </SafeAreaView>
    );
  }

  const total = data?.total || 0;
  const resolved = (data?.resolved || 0) + (data?.closed || 0);
  const resolutionRate = data?.resolutionRate ?? 0;
  const avgRating = data?.feedback?.averageRating ?? 0;
  const totalReviews = data?.feedback?.totalFeedback ?? 0;
  const departments = data?.departments || [];
  const categories = data?.categories || [];
  const monthlyTrend = data?.monthlyTrend || [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchReports(); }} tintColor={COLORS.adminAccent} />}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Analytics & Reports</Text>
        <Text style={styles.subtitle}>Resolution performance, department workload, and satisfaction</Text>

        <ErrorBanner message={errorMsg} onRetry={fetchReports} />

        <View style={styles.rateCard}>
          <View>
            <Text style={styles.rateLabel}>Resolution Rate</Text>
            <Text style={styles.rateNumber}>{resolutionRate}%</Text>
            <Text style={styles.rateSub}>{resolved} of {total} cases resolved • Avg {data?.avgResolutionHours ?? 0}h</Text>
          </View>
          <View style={styles.rateIconCircle}>
            <Ionicons name="pie-chart" size={30} color={COLORS.success} />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Status Breakdown</Text>
        <View style={styles.grid}>
          {[
            { label: 'Submitted / Pending', val: (data?.submitted || 0) + (data?.pending || 0), color: COLORS.warning },
            { label: 'In Progress', val: data?.inProgress || 0, color: COLORS.info },
            { label: 'Forwarded', val: data?.forwarded || 0, color: '#06b6d4' },
            { label: 'Resolved / Closed', val: resolved, color: COLORS.success },
            { label: 'Reopened', val: data?.reopened || 0, color: '#f97316' },
            { label: 'Rejected', val: data?.rejected || 0, color: COLORS.danger },
          ].map((box) => (
            <View key={box.label} style={styles.statBox}>
              <Text style={[styles.statNum, { color: box.color }]}>{box.val}</Text>
              <Text style={styles.statLbl}>{box.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Student Satisfaction</Text>
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={styles.avgText}>{Number(avgRating).toFixed(1)} / 5.0</Text>
              <Text style={styles.metaText}>{totalReviews} total review{totalReviews !== 1 ? 's' : ''}</Text>
            </View>
            <Ionicons name="star" size={28} color={COLORS.warning} />
          </View>
          {recentFeedbacks.map((fb) => (
            <View key={fb.id} style={styles.fbRow}>
              <Text style={styles.fbHeader}>{fb.student_name} • {fb.rating} ★ ({fb.ticket_number})</Text>
              {!!fb.comments && <Text style={styles.fbComment}>"{fb.comments}"</Text>}
            </View>
          ))}
        </View>

        {categories.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Complaints by Category</Text>
            <View style={styles.card}>
              {categories.map((c) => {
                const pct = total > 0 ? Math.round((c.count / total) * 100) : 0;
                return (
                  <View key={c.categoryId} style={styles.barRow}>
                    <View style={styles.barTop}>
                      <Text style={styles.barLabel}>{c.categoryName}</Text>
                      <Text style={styles.barCount}>{c.count} ({pct}%)</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.max(pct, 3)}%`, backgroundColor: COLORS.primary }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {departments.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Department Workload</Text>
            <View style={styles.card}>
              {departments.map((d) => {
                const pct = total > 0 ? Math.round((d.count / total) * 100) : 0;
                return (
                  <View key={d.departmentId} style={styles.barRow}>
                    <View style={styles.barTop}>
                      <Text style={styles.barLabel}>{d.departmentName}</Text>
                      <Text style={styles.barCount}>{d.count} ({pct}%)</Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.max(pct, 3)}%`, backgroundColor: COLORS.adminAccent }]} />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {monthlyTrend.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Monthly Trend (Last 6 Months)</Text>
            <View style={styles.card}>
              {monthlyTrend.map((m) => (
                <View key={m.month} style={styles.trendRow}>
                  <Text style={styles.trendMonth}>{m.month}</Text>
                  <Text style={styles.trendMeta}>{m.submitted} submitted • {m.resolved} resolved</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 18 },
  rateCard: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  rateLabel: { fontSize: 12, fontWeight: '700', color: COLORS.success, textTransform: 'uppercase' },
  rateNumber: { fontSize: 34, fontWeight: '800', color: COLORS.textPrimary, marginVertical: 2 },
  rateSub: { fontSize: 12, color: COLORS.textSecondary },
  rateIconCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(16,185,129,0.2)', justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statBox: { width: '48%', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 14, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLbl: { fontSize: 11, color: COLORS.textSecondary, marginTop: 4 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 16, marginBottom: 20 },
  avgText: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary },
  metaText: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  fbRow: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  fbHeader: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  fbComment: { fontSize: 12, color: COLORS.textSecondary, fontStyle: 'italic', marginTop: 3 },
  barRow: { marginBottom: 12 },
  barTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  barLabel: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '600' },
  barCount: { fontSize: 12, color: COLORS.textSecondary },
  track: { height: 7, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  trendRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  trendMonth: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 13 },
  trendMeta: { color: COLORS.textSecondary, fontSize: 12 },
});
