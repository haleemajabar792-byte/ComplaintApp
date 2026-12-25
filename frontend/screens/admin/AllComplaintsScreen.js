import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { StatusBadge, PriorityBadge } from '../../components/Badges';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

const STATUS_FILTERS = [
  { key: 'All', label: 'All' },
  { key: 'Submitted', label: 'Submitted' },
  { key: 'Pending', label: 'Pending' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Forwarded to Department', label: 'Forwarded' },
  { key: 'Reopened', label: 'Reopened' },
  { key: 'history', label: 'Resolved / History' },
];

export default function AllComplaintsScreen({ navigation }) {
  const [complaints, setComplaints] = useState([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sort, setSort] = useState('queue');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchComplaints = useCallback(
    async ({ pageNum = 1, append = false } = {}) => {
      try {
        setErrorMsg('');
        const params = { page: pageNum, limit: 20, sort };
        if (statusFilter !== 'All') params.status = statusFilter;
        if (search.trim()) params.search = search.trim();

        const res = await apiClient.get('/admin/complaints', { params });
        const rows = res.data?.complaints || [];
        const meta = res.data?.meta || {};

        setComplaints((prev) => (append ? [...prev, ...rows] : rows));
        setPage(pageNum);
        setHasNext(Boolean(meta.hasNext));
        setTotal(meta.total ?? rows.length);
      } catch (err) {
        setErrorMsg(extractErrorMessage(err, 'Failed to load complaint queue.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [statusFilter, search, sort]
  );

  useFocusEffect(
    useCallback(() => {
      fetchComplaints({ pageNum: 1, append: false });
    }, [fetchComplaints])
  );

  const cycleSort = () => {
    const order = ['queue', 'newest', 'oldest', 'priority'];
    setSort(order[(order.indexOf(sort) + 1) % order.length]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Complaint Queue</Text>
          <Text style={styles.subtitle}>{total} total • Sorted by {sort.toUpperCase()}</Text>
        </View>
        <TouchableOpacity style={styles.sortBtn} onPress={cycleSort}>
          <Ionicons name="swap-vertical-outline" size={15} color={COLORS.adminAccent} />
          <Text style={styles.sortText}>{sort.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={17} color={COLORS.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search complaint no., title, student, roll no..."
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
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setStatusFilter(f.key)}
            >
              <Text style={[styles.chipText, active && { color: '#fff' }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: 16 }}>
        <ErrorBanner message={errorMsg} onRetry={() => fetchComplaints({ pageNum: 1, append: false })} />
      </View>

      {loading ? (
        <LoadingState message="Loading complaint queue..." color={COLORS.adminAccent} />
      ) : complaints.length === 0 ? (
        <EmptyState title="No complaints match" subtitle="Adjust your search or status filter." />
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchComplaints({ pageNum: 1, append: false }); }} tintColor={COLORS.adminAccent} />}
          onEndReached={() => { if (hasNext && !loadingMore) { setLoadingMore(true); fetchComplaints({ pageNum: page + 1, append: true }); } }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.adminAccent} style={{ marginVertical: 12 }} /> : null}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('ComplaintDetailAdmin', { complaintId: item.id, complaint: item })}
              activeOpacity={0.8}
            >
              <View style={styles.cardTop}>
                <Text style={styles.ticket}>{item.ticketNumber}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <StatusBadge status={item.status} compact />
                  <PriorityBadge priority={item.priority} />
                </View>
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <View style={styles.cardBottom}>
                <Text style={styles.metaText}>{item.studentName} • {item.categoryName}</Text>
                <Text style={styles.metaText}>{item.departmentName || 'Unassigned'}</Text>
              </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.adminSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  sortText: { color: COLORS.adminAccent, fontSize: 11, fontWeight: '700' },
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
  chipScroll: { maxHeight: 38, marginBottom: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.adminAccent, borderColor: COLORS.adminAccent },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ticket: { fontSize: 12, fontWeight: '800', color: COLORS.adminAccent },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 8 },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between' },
  metaText: { fontSize: 11, color: COLORS.textMuted },
});
