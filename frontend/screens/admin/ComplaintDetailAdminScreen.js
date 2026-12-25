import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
  Linking,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { API_URL } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge, PriorityBadge } from '../../components/Badges';
import { LoadingState, ErrorBanner } from '../../components/StateViews';
import { ALLOWED_TRANSITIONS, COLORS } from '../../theme/theme';

function InfoRow({ icon, label, value }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={15} color={COLORS.textMuted} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>{value || '—'}</Text>
    </View>
  );
}

export default function ComplaintDetailAdminScreen({ route, navigation }) {
  const { user } = useAuth();
  const initial = route.params?.complaint || null;
  const complaintId = route.params?.complaintId || initial?.id;

  const [complaint, setComplaint] = useState(initial);
  const [departments, setDepartments] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Status modal
  const [statusModal, setStatusModal] = useState(false);
  const [nextStatus, setNextStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Forward modal
  const [assignModal, setAssignModal] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState(initial?.departmentId || null);
  const [forwardRemarks, setForwardRemarks] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Deadline modal
  const [deadlineModal, setDeadlineModal] = useState(false);
  const [deadlineInput, setDeadlineInput] = useState('');
  const [savingDeadline, setSavingDeadline] = useState(false);

  // Response box
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  const loadData = useCallback(async () => {
    if (!complaintId) {
      setLoading(false);
      return;
    }
    try {
      setErrorMsg('');
      const [compRes, deptRes, fbRes] = await Promise.all([
        apiClient.get(`/complaints/${complaintId}`),
        apiClient.get('/departments'),
        apiClient.get(`/feedback/complaint/${complaintId}`).catch(() => ({ data: {} })),
      ]);
      if (compRes.data?.complaint) {
        setComplaint(compRes.data.complaint);
        setSelectedDeptId(compRes.data.complaint.departmentId || null);
      }
      if (deptRes.data?.departments) setDepartments(deptRes.data.departments);
      if (fbRes.data?.feedback) setFeedback(fbRes.data.feedback);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load complaint details.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [complaintId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allowedNextStatuses = ALLOWED_TRANSITIONS[complaint?.status] || [];

  const confirmStatusUpdate = async () => {
    if (!nextStatus) {
      Alert.alert('Select Status', 'Please choose a target status.');
      return;
    }
    if (['Rejected', 'Closed'].includes(nextStatus) && !statusNote.trim()) {
      Alert.alert('Reason Required', `Please enter remarks/reason when marking as ${nextStatus}.`);
      return;
    }

    setSavingStatus(true);
    try {
      const res = await apiClient.patch(`/admin/complaints/${complaintId}/status`, {
        status: nextStatus,
        remarks: statusNote.trim() || undefined,
      });
      if (res.data?.complaint) setComplaint(res.data.complaint);
      setStatusModal(false);
      setStatusNote('');
      Alert.alert('Status Updated', `Complaint moved to ${nextStatus}.`);
    } catch (err) {
      Alert.alert('Update Failed', extractErrorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  };

  const confirmForward = async () => {
    if (!selectedDeptId) return;
    setAssigning(true);
    try {
      const res = await apiClient.post(`/admin/complaints/${complaintId}/forward`, {
        departmentId: selectedDeptId,
        remarks: forwardRemarks.trim() || undefined,
      });
      if (res.data?.complaint) setComplaint(res.data.complaint);
      setAssignModal(false);
      setForwardRemarks('');
      Alert.alert('Forwarded', `Complaint forwarded to ${res.data?.departmentName || 'department'} with notification.`);
    } catch (err) {
      Alert.alert('Forward Failed', extractErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const confirmDeadline = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineInput.trim())) {
      Alert.alert('Invalid Date', 'Enter deadline in YYYY-MM-DD format (e.g. 2026-12-15).');
      return;
    }
    setSavingDeadline(true);
    try {
      const res = await apiClient.patch(`/admin/complaints/${complaintId}/deadline`, {
        deadlineAt: `${deadlineInput.trim()}T17:00:00Z`,
      });
      if (res.data?.complaint) setComplaint(res.data.complaint);
      setDeadlineModal(false);
      Alert.alert('Deadline Set', `Target resolution date set to ${deadlineInput.trim()}.`);
    } catch (err) {
      Alert.alert('Failed', extractErrorMessage(err));
    } finally {
      setSavingDeadline(false);
    }
  };

  const handleSendReply = async () => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    try {
      await apiClient.post(`/complaints/${complaintId}/responses`, {
        message: replyText.trim(),
        isInternal,
      });
      setReplyText('');
      setIsInternal(false);
      await loadData();
    } catch (err) {
      Alert.alert('Failed', extractErrorMessage(err));
    } finally {
      setSendingReply(false);
    }
  };

  if (loading && !complaint) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading complaint..." color={COLORS.adminAccent} />
      </SafeAreaView>
    );
  }

  if (!complaint) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={{ padding: 20 }}>
          <ErrorBanner message={errorMsg || 'Complaint not found.'} onRetry={loadData} />
        </View>
      </SafeAreaView>
    );
  }

  const canForward = ['admin', 'super_admin'].includes(user?.role);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{complaint.ticketNumber}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => { setDeadlineInput(''); setDeadlineModal(true); }}>
          <Ionicons name="alarm-outline" size={20} color={COLORS.adminAccent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={COLORS.adminAccent} />}
      >
        <ErrorBanner message={errorMsg} onRetry={loadData} />

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </View>

        <Text style={styles.title}>{complaint.title}</Text>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.btn, allowedNextStatuses.length === 0 && { opacity: 0.4 }]}
            onPress={() => {
              setNextStatus(allowedNextStatuses[0] || '');
              setStatusNote('');
              setStatusModal(true);
            }}
            disabled={allowedNextStatuses.length === 0}
          >
            <Ionicons name="sync-outline" size={17} color="#fff" />
            <Text style={styles.btnText}>Update Status</Text>
          </TouchableOpacity>

          {canForward && (
            <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => setAssignModal(true)}>
              <Ionicons name="git-branch-outline" size={17} color={COLORS.adminAccent} />
              <Text style={[styles.btnText, { color: COLORS.adminAccent }]}>Forward Dept</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.infoBox}>
          <InfoRow icon="person-outline" label="Student" value={complaint.studentName} />
          <View style={styles.infoDiv} />
          <InfoRow icon="id-card-outline" label="Roll No." value={complaint.studentRollNumber} />
          <View style={styles.infoDiv} />
          <InfoRow icon="pricetag-outline" label="Category" value={complaint.categoryName} />
          <View style={styles.infoDiv} />
          <InfoRow icon="business-outline" label="Department" value={complaint.departmentName || 'Unassigned'} />
          <View style={styles.infoDiv} />
          <InfoRow icon="alarm-outline" label="Deadline" value={complaint.deadlineAt ? new Date(complaint.deadlineAt).toDateString() : 'Not set'} />
        </View>

        <Text style={styles.sectionTitle}>Description</Text>
        <View style={styles.box}>
          <Text style={styles.descText}>{complaint.description}</Text>
        </View>

        {Array.isArray(complaint.attachments) && complaint.attachments.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Attachments</Text>
            <View style={styles.box}>
              {complaint.attachments.map((att) => (
                <TouchableOpacity key={att.id} style={styles.attachRow} onPress={() => Linking.openURL(`${API_URL}${att.file_path}`)}>
                  <Ionicons name="document-attach-outline" size={17} color={COLORS.adminAccent} />
                  <Text style={styles.attachName} numberOfLines={1}>{att.original_name}</Text>
                  <Ionicons name="open-outline" size={15} color={COLORS.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>Responses & Internal Notes</Text>
        <View style={styles.box}>
          {(complaint.responses || []).length === 0 ? (
            <Text style={styles.muted}>No responses recorded yet.</Text>
          ) : (
            complaint.responses.map((r) => (
              <View key={r.id} style={[styles.msgBubble, r.is_internal ? styles.msgInternal : null]}>
                <View style={styles.msgHeader}>
                  <Text style={styles.msgSender}>
                    {r.responder_name || r.responder_role} {r.is_internal ? '(Internal Note)' : ''}
                  </Text>
                  <Text style={styles.msgTime}>{new Date(r.created_at).toLocaleString()}</Text>
                </View>
                <Text style={styles.msgBody}>{r.message}</Text>
              </View>
            ))
          )}

          <View style={styles.internalRow}>
            <Text style={styles.internalLabel}>Internal Staff Note (hidden from student)</Text>
            <Switch
              value={isInternal}
              onValueChange={setIsInternal}
              trackColor={{ false: '#1f2937', true: COLORS.adminSoft }}
              thumbColor={isInternal ? COLORS.adminAccent : COLORS.textMuted}
            />
          </View>
          <View style={styles.replyRow}>
            <TextInput
              style={styles.replyInput}
              placeholder={isInternal ? 'Write internal staff note...' : 'Write response to student...'}
              placeholderTextColor={COLORS.placeholder}
              value={replyText}
              onChangeText={setReplyText}
              multiline
            />
            <TouchableOpacity style={styles.replyBtn} onPress={handleSendReply} disabled={sendingReply || !replyText.trim()}>
              {sendingReply ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={16} color="#fff" />}
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Audit History</Text>
        <View style={styles.box}>
          {(complaint.history || []).map((h) => (
            <View key={h.id} style={styles.histRow}>
              <Text style={styles.histTitle}>
                {h.action.replace(/_/g, ' ')}{h.to_status ? ` → ${h.to_status}` : ''}
              </Text>
              <Text style={styles.histMeta}>{h.actor_name} ({h.actor_role}) • {new Date(h.created_at).toLocaleString()}</Text>
              {!!h.remarks && <Text style={styles.histRemarks}>{h.remarks}</Text>}
            </View>
          ))}
        </View>

        {feedback && (
          <>
            <Text style={styles.sectionTitle}>Student Feedback</Text>
            <View style={[styles.box, { borderColor: 'rgba(245,158,11,0.35)' }]}>
              <Text style={{ color: COLORS.warning, fontWeight: '800', marginBottom: 4 }}>{feedback.rating} / 5 Stars</Text>
              <Text style={{ color: COLORS.textSecondary }}>{feedback.comments || 'No comment provided.'}</Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* Update Status Modal */}
      <Modal visible={statusModal} transparent animationType="slide" onRequestClose={() => setStatusModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Update Status</Text>
            <Text style={styles.modalSub}>Allowed transitions from {complaint.status}:</Text>
            <View style={styles.statusChoices}>
              {allowedNextStatuses.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.statusChip, nextStatus === s && styles.statusChipActive]}
                  onPress={() => setNextStatus(s)}
                >
                  <Text style={[styles.statusChipText, nextStatus === s && { color: '#fff' }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.noteInput}
              placeholder={['Rejected', 'Closed'].includes(nextStatus) ? 'Reason required...' : 'Remarks (saved in timeline)...'}
              placeholderTextColor={COLORS.placeholder}
              value={statusNote}
              onChangeText={setStatusNote}
              multiline
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setStatusModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmStatusUpdate} disabled={savingStatus}>
                {savingStatus ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Confirm</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Forward Department Modal */}
      <Modal visible={assignModal} transparent animationType="slide" onRequestClose={() => setAssignModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Forward to Department</Text>
            <ScrollView style={{ maxHeight: 240, marginBottom: 12 }}>
              {departments.map((d) => {
                const active = selectedDeptId === d.id;
                return (
                  <TouchableOpacity key={d.id} style={[styles.deptRow, active && styles.deptRowActive]} onPress={() => setSelectedDeptId(d.id)}>
                    <Text style={[styles.deptText, active && { color: '#fff', fontWeight: '700' }]}>{d.name}</Text>
                    {active && <Ionicons name="checkmark-circle" size={18} color={COLORS.adminAccent} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TextInput
              style={styles.noteInput}
              placeholder="Forwarding remarks (emailed to department)..."
              placeholderTextColor={COLORS.placeholder}
              value={forwardRemarks}
              onChangeText={setForwardRemarks}
              multiline
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setAssignModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirm, { backgroundColor: COLORS.adminAccent }]} onPress={confirmForward} disabled={assigning || !selectedDeptId}>
                {assigning ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Forward</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Set Deadline Modal */}
      <Modal visible={deadlineModal} transparent animationType="slide" onRequestClose={() => setDeadlineModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Set Resolution Deadline</Text>
            <Text style={styles.modalSub}>Enter date as YYYY-MM-DD (e.g. 2026-12-20):</Text>
            <TextInput
              style={styles.deadlineInput}
              placeholder="2026-12-20"
              placeholderTextColor={COLORS.placeholder}
              value={deadlineInput}
              onChangeText={setDeadlineInput}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setDeadlineModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmDeadline} disabled={savingDeadline}>
                {savingDeadline ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save Deadline</Text>}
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.adminAccent },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  btn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: COLORS.primary, height: 46, borderRadius: 12 },
  btnOutline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.adminAccent },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  infoBox: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, marginBottom: 18 },
  infoRow: { flexDirection: 'row', alignItems: 'center', padding: 13, gap: 10 },
  infoLabel: { fontSize: 12, color: COLORS.textMuted, width: 85 },
  infoValue: { flex: 1, fontSize: 13, color: COLORS.textPrimary, fontWeight: '600', textAlign: 'right' },
  infoDiv: { height: 1, backgroundColor: COLORS.border },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  box: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, marginBottom: 18 },
  descText: { color: '#d1d5db', fontSize: 14, lineHeight: 21 },
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  attachName: { flex: 1, color: COLORS.textPrimary, fontSize: 13 },
  muted: { color: COLORS.textMuted, fontSize: 13, marginBottom: 10 },
  msgBubble: { backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 10, padding: 10, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  msgInternal: { borderLeftColor: COLORS.adminAccent, backgroundColor: 'rgba(245,158,11,0.08)' },
  msgHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  msgSender: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  msgTime: { fontSize: 10, color: COLORS.textMuted },
  msgBody: { fontSize: 13, color: '#d1d5db' },
  internalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 8 },
  internalLabel: { fontSize: 11, color: COLORS.textSecondary },
  replyRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  replyInput: { flex: 1, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, color: COLORS.textPrimary, padding: 10, maxHeight: 90 },
  replyBtn: { width: 42, height: 42, borderRadius: 10, backgroundColor: COLORS.adminAccent, justifyContent: 'center', alignItems: 'center' },
  histRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  histTitle: { color: COLORS.textPrimary, fontSize: 13, fontWeight: '700' },
  histMeta: { color: COLORS.adminAccent, fontSize: 11, marginTop: 2 },
  histRemarks: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 14 },
  statusChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  statusChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  statusChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  statusChipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  noteInput: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, color: COLORS.textPrimary, padding: 12, minHeight: 75, textAlignVertical: 'top', marginBottom: 14 },
  deadlineInput: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, color: COLORS.textPrimary, padding: 12, marginBottom: 14 },
  deptRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginBottom: 8 },
  deptRowActive: { borderColor: COLORS.adminAccent, backgroundColor: COLORS.adminSoft },
  deptText: { color: COLORS.textSecondary, fontSize: 14 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  modalCancel: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  modalConfirm: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
});
