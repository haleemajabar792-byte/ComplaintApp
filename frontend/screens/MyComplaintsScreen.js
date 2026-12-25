import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { LoadingState, EmptyState, ErrorBanner } from '../components/StateViews';
import { COLORS, STATUS_CONFIG } from '../theme/theme';

const STATUS_TABS = ['All', 'Submitted', 'Pending', 'In Progress', 'Forwarded to Department', 'Resolved', 'Closed', 'Rejected', 'Reopened'];

export default function MyComplaintsScreen({ navigation }) {
  const [complaints, setComplaints] = useState([]);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [total, setTotal] = useState(0);

  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiClient.get('/categories').then((res) => setCategories(res.data?.categories || [])).catch(() => {});
  }, []);

  const fetchComplaints = useCallback(
    async ({ pageNum = 1, append = false } = {}) => {
      try {
        setErrorMsg('');
        const params = { page: pageNum, limit: 15, sort };
        if (statusFilter !== 'All') params.status = statusFilter;
        if (categoryFilter) params.categoryId = categoryFilter;
        if (search.trim()) params.search = search.trim();

        const res = await apiClient.get('/complaints/my-complaints', { params });
        const rows = res.data?.complaints || [];
        const meta = res.data?.meta || {};

        setComplaints((prev) => (append ? [...prev, ...rows] : rows));
        setPage(pageNum);
        setHasNext(Boolean(meta.hasNext));
        setTotal(meta.total ?? rows.length);
      } catch (err) {
        setErrorMsg(extractErrorMessage(err, 'Failed to load your complaints.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [statusFilter, categoryFilter, search, sort]
  );

  useFocusEffect(
    useCallback(() => {
      fetchComplaints({ pageNum: 1, append: false });
    }, [fetchComplaints])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchComplaints({ pageNum: 1, append: false });
  };

  const onLoadMore = () => {
    if (!hasNext || loadingMore) return;
    setLoadingMore(true);
    fetchComplaints({ pageNum: page + 1, append: true });
  };

  const handleWithdraw = (item) => {
    Alert.alert('Withdraw Complaint', `Withdraw ${item.ticketNumber}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Withdraw',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/complaints/${item.id}`);
            setComplaints((prev) => prev.filter((c) => c.id !== item.id));
            setTotal((t) => Math.max(0, t - 1));
          } catch (err) {
            Alert.alert('Cannot Withdraw', extractErrorMessage(err));
          }
        },
      },
    ]);
  };

  const cycleSort = () => {
    const order = ['newest', 'oldest', 'priority'];
    const next = order[(order.indexOf(sort) + 1) % order.length];
    setSort(next);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Complaints</Text>
          <Text style={styles.headerCount}>{total} complaint{total !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity style={styles.sortBtn} onPress={cycleSort}>
          <Ionicons name="swap-vertical-outline" size={15} color={COLORS.primary} />
          <Text style={styles.sortText}>{sort.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={17} color={COLORS.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search complaint no. or title..."
          placeholderTextColor={COLORS.placeholder}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
          onSubmitEditing={() => fetchComplaints({ pageNum: 1, append: false })}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab;
          const color = tab === 'All' ? COLORS.primary : STATUS_CONFIG[tab]?.color || COLORS.primary;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}
              onPress={() => setStatusFilter(tab)}
            >
              <Text style={[styles.chipText, active && { color: '#fff' }]}>{tab}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {categories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}>
          <TouchableOpacity
            style={[styles.catChip, !categoryFilter && styles.catChipActive]}
            onPress={() => setCategoryFilter('')}
          >
            <Text style={[styles.catText, !categoryFilter && { color: COLORS.primary }]}>All Categories</Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const active = String(categoryFilter) === String(cat.id);
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setCategoryFilter(String(cat.id))}
              >
                <Text style={[styles.catText, active && { color: COLORS.primary }]}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <View style={{ paddingHorizontal: 16 }}>
        <ErrorBanner message={errorMsg} onRetry={() => fetchComplaints({ pageNum: 1, append: false })} />
      </View>

      {loading ? (
        <LoadingState message="Loading complaints..." />
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No complaints found"
          subtitle="Try clearing your filters or submit a new complaint."
          actionLabel="New Complaint"
          onAction={() => navigation.navigate('Submit')}
        />
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 14 }} /> : null}
          renderItem={({ item }) => {
            const canWithdraw = ['Submitted', 'Pending'].includes(item.status);
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.ticket}>{item.ticketNumber}</Text>
                  <View style={styles.badgesRow}>
                    <StatusBadge status={item.status} compact />
                    <PriorityBadge priority={item.priority} />
                  </View>
                </View>

                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>{item.categoryName} • {item.departmentName || 'Unassigned'}</Text>
                  <Text style={styles.metaText}>{new Date(item.submittedAt).toLocaleDateString()}</Text>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => navigation.navigate('ComplaintDetail', { complaintId: item.id, complaint: item })}
                  >
                    <Ionicons name="eye-outline" size={14} color="#fff" />
                    <Text style={styles.viewBtnText}>View & Track</Text>
                  </TouchableOpacity>
                  {canWithdraw && (
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleWithdraw(item)}>
                      <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  headerCount: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  sortText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, color: COLORS.textPrimary, fontSize: 13 },
  chipScroll: { maxHeight: 38, marginBottom: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  catText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ticket: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  badgesRow: { flexDirection: 'row', gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
  cardDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, marginBottom: 10 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  metaText: { fontSize: 11, color: COLORS.textMuted },
  cardActions: { flexDirection: 'row', gap: 8 },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    paddingVertical: 9,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  viewBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  deleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: COLORS.dangerSoft,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
  },
});
