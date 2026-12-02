import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { PriorityBadge } from '../../components/Badges';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

export default function AssignScreen() {
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [selected, setSelected] = useState(null);
  const [selectedDept, setSelectedDept] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [assigning, setAssigning] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setErrorMsg('');
      const [compRes, deptRes] = await Promise.all([
        apiClient.get('/admin/complaints', { params: { status: 'Submitted,Pending,unassigned', sort: 'queue', limit: 50 } }),
        apiClient.get('/departments'),
      ]);
      const all = compRes.data?.complaints || [];
      setComplaints(all.filter((c) => !c.departmentId || ['Submitted', 'Pending'].includes(c.status)));
      setDepartments(deptRes.data?.departments || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load unassigned complaints.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const confirmAssign = async () => {
    if (!selectedDept || !selected) return;
    setAssigning(true);
    try {
      await apiClient.post(`/admin/complaints/${selected.id}/forward`, {
        departmentId: selectedDept.id,
        remarks: remarks.trim() || undefined,
      });
      setComplaints((prev) => prev.filter((c) => c.id !== selected.id));
      setModalVisible(false);
      setRemarks('');
      Alert.alert('Forwarded', `${selected.ticketNumber} routed to ${selectedDept.name}.`);
    } catch (err) {
      Alert.alert('Routing Failed', extractErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={styles.header}>
        <Text style={styles.title}>Route to Department</Text>
        <View style={styles.countPill}>
          <Text style={styles.countText}>{complaints.length} waiting</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <ErrorBanner message={errorMsg} onRetry={fetchData} />
      </View>

      {loading ? (
        <LoadingState message="Loading routing queue..." color={COLORS.adminAccent} />
      ) : complaints.length === 0 ? (
        <EmptyState icon="checkmark-done-circle-outline" title="All caught up!" subtitle="No pending or unassigned complaints." />
      ) : (
        <FlatList
          data={complaints}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={COLORS.adminAccent} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Text style={styles.ticket}>{item.ticketNumber}</Text>
                  <PriorityBadge priority={item.priority} />
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                <Text style={styles.metaText}>{item.categoryName} • {item.studentName}</Text>
              </View>
              <TouchableOpacity
                style={styles.assignBtn}
                onPress={() => {
                  setSelected(item);
                  setSelectedDept(null);
                  setRemarks('');
                  setModalVisible(true);
                }}
              >
                <Ionicons name="git-branch-outline" size={15} color={COLORS.adminAccent} />
                <Text style={styles.assignBtnText}>Route</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Forward {selected?.ticketNumber}</Text>
            <Text style={styles.modalSub} numberOfLines={2}>{selected?.title}</Text>

            <FlatList
              data={departments}
              keyExtractor={(d) => String(d.id)}
              style={{ maxHeight: 240, marginBottom: 12 }}
              renderItem={({ item: dept }) => {
                const active = selectedDept?.id === dept.id;
                return (
                  <TouchableOpacity style={[styles.deptRow, active && styles.deptRowActive]} onPress={() => setSelectedDept(dept)}>
                    <View>
                      <Text style={[styles.deptName, active && { color: '#fff', fontWeight: '700' }]}>{dept.name}</Text>
                      <Text style={styles.deptEmail}>{dept.contact_email}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={18} color={COLORS.adminAccent} />}
                  </TouchableOpacity>
                );
              }}
            />

            <TextInput
              style={styles.remarksInput}
              placeholder="Optional instructions for department head..."
              placeholderTextColor={COLORS.placeholder}
              value={remarks}
              onChangeText={setRemarks}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, (!selectedDept || assigning) && { opacity: 0.5 }]}
                onPress={confirmAssign}
                disabled={!selectedDept || assigning}
              >
                {assigning ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Forward & Notify</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  countPill: { backgroundColor: COLORS.adminSoft, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 },
  countText: { color: COLORS.adminAccent, fontSize: 11, fontWeight: '700' },
  list: { paddingHorizontal: 16, paddingBottom: 30 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ticket: { fontSize: 11, fontWeight: '800', color: COLORS.adminAccent },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
  metaText: { fontSize: 11, color: COLORS.textMuted },
  assignBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  assignBtnText: { color: COLORS.adminAccent, fontSize: 12, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 14 },
  deptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  deptRowActive: { borderColor: COLORS.adminAccent, backgroundColor: COLORS.adminSoft },
  deptName: { fontSize: 14, color: COLORS.textSecondary },
  deptEmail: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  remarksInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.textPrimary,
    padding: 12,
    marginBottom: 14,
  },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 10, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  confirmBtn: { flex: 2, height: 48, borderRadius: 10, backgroundColor: COLORS.adminAccent, justifyContent: 'center', alignItems: 'center' },
});
