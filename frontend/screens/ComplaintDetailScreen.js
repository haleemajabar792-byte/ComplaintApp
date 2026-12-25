import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { API_URL } from '../config/api';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { LoadingState, ErrorBanner } from '../components/StateViews';
import { COLORS } from '../theme/theme';

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLeft}>
        <Ionicons name={icon} size={16} color={COLORS.primary} style={{ marginRight: 8 }} />
        <Text style={styles.detailLabel}>{label}</Text>
      </View>
      <Text style={styles.detailValue} numberOfLines={2}>{value || '—'}</Text>
    </View>
  );
}

export default function ComplaintDetailScreen({ route, navigation }) {
  const paramComplaint = route.params?.complaint || null;
  const complaintId = route.params?.complaintId || paramComplaint?.id;

  const [complaint, setComplaint] = useState(paramComplaint);
  const [feedback, setFeedback] = useState(null);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reopen modal
  const [reopenModal, setReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!complaintId) {
      setLoading(false);
      return;
    }
    try {
      setErrorMsg('');
      const [compRes, fbRes] = await Promise.all([
        apiClient.get(`/complaints/${complaintId}`),
        apiClient.get(`/feedback/complaint/${complaintId}`).catch(() => ({ data: {} })),
      ]);
      if (compRes.data?.complaint) {
        setComplaint(compRes.data.complaint);
      }
      if (fbRes.data?.feedback) {
        setFeedback(fbRes.data.feedback);
        setRating(fbRes.data.feedback.rating || 5);
        setComments(fbRes.data.feedback.comments || '');
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load complaint details.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [complaintId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleSendReply = async () => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    try {
      await apiClient.post(`/complaints/${complaintId}/responses`, {
        message: replyText.trim(),
      });
      setReplyText('');
      await loadDetail();
    } catch (err) {
      Alert.alert('Reply Failed', extractErrorMessage(err));
    } finally {
      setSendingReply(false);
    }
  };

  const handleSaveEdit = async () => {
    if (editTitle.trim().length < 5 || editDesc.trim().length < 10) {
      Alert.alert('Validation', 'Title (min 5 chars) and description (min 10 chars) are required.');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await apiClient.put(`/complaints/${complaintId}`, {
        title: editTitle.trim(),
        description: editDesc.trim(),
      });
      if (res.data?.complaint) setComplaint(res.data.complaint);
      setEditModal(false);
      Alert.alert('Updated', 'Your complaint details have been updated.');
    } catch (err) {
      Alert.alert('Update Failed', extractErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleWithdraw = () => {
    Alert.alert('Withdraw Complaint', 'Are you sure you want to withdraw this complaint?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Withdraw',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/complaints/${complaintId}`);
            Alert.alert('Withdrawn', 'Complaint has been withdrawn.', [
              { text: 'OK', onPress: () => navigation.goBack() },
            ]);
          } catch (err) {
            Alert.alert('Error', extractErrorMessage(err));
          }
        },
      },
    ]);
  };

  const handleReopen = async () => {
    if (reopenReason.trim().length < 5) {
      Alert.alert('Reason Required', 'Please explain why you are reopening this complaint.');
      return;
    }
    setReopening(true);
    try {
      const res = await apiClient.post(`/complaints/${complaintId}/reopen`, {
        reason: reopenReason.trim(),
      });
      if (res.data?.complaint) setComplaint(res.data.complaint);
      setReopenReason('');
      setReopenModal(false);
      Alert.alert('Reopened', 'Your complaint has been reopened for review.');
    } catch (err) {
      Alert.alert('Cannot Reopen', extractErrorMessage(err));
    } finally {
      setReopening(false);
    }
  };

  const handleSubmitFeedback = async () => {
    setSubmittingFeedback(true);
    try {
      const res = await apiClient.post('/feedback', {
        complaintId: Number(complaintId),
        rating,
        comments,
      });
      if (res.data?.feedback) setFeedback(res.data.feedback);
      Alert.alert('Thank You', 'Your feedback has been recorded.');
    } catch (err) {
      Alert.alert('Error', extractErrorMessage(err));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  if (loading && !complaint) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading complaint details..." />
      </SafeAreaView>
    );
  }

  if (!complaint) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={48} color={COLORS.danger} />
          <Text style={styles.errText}>Complaint not found</Text>
          <TouchableOpacity style={styles.backFallbackBtn} onPress={() => navigation.goBack()}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const canModify = ['Submitted', 'Pending'].includes(complaint.status);
  const isResolvedOrClosed = ['Resolved', 'Closed'].includes(complaint.status);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      <View style={styles.topBar}>
        <TouchableOpacity style={styles.topBackBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{complaint.ticketNumber || `Complaint #${complaint.id}`}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDetail(); }} tintColor={COLORS.primary} />}
        >
          <ErrorBanner message={errorMsg} onRetry={loadDetail} />

          <Text style={styles.title}>{complaint.title}</Text>
          <Text style={styles.date}>Submitted {new Date(complaint.submittedAt || complaint.createdAt).toLocaleString()}</Text>

          <View style={styles.badgeRow}>
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
            {complaint.isAnonymous && (
              <View style={styles.anonTag}>
                <Ionicons name="eye-off-outline" size={12} color={COLORS.purple} />
                <Text style={styles.anonTagText}>Anonymous</Text>
              </View>
            )}
          </View>

          {canModify && (
            <View style={styles.studentActionRow}>
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => {
                  setEditTitle(complaint.title);
                  setEditDesc(complaint.description);
                  setEditModal(true);
                }}
              >
                <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                <Text style={styles.editBtnText}>Edit Complaint</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.withdrawBtn} onPress={handleWithdraw}>
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                <Text style={styles.withdrawBtnText}>Withdraw</Text>
              </TouchableOpacity>
            </View>
          )}

          {isResolvedOrClosed && (
            <TouchableOpacity style={styles.reopenBtn} onPress={() => setReopenModal(true)}>
              <Ionicons name="refresh-circle-outline" size={18} color={COLORS.warning} />
              <Text style={styles.reopenBtnText}>Unsatisfied? Reopen Complaint</Text>
            </TouchableOpacity>
          )}

          <View style={styles.card}>
            <DetailRow icon="folder-outline" label="Category" value={complaint.categoryName} />
            <View style={styles.separator} />
            <DetailRow icon="git-branch-outline" label="Department" value={complaint.departmentName || 'Awaiting Assignment'} />
            <View style={styles.separator} />
            <DetailRow icon="business-outline" label="Institute" value={complaint.institute} />
            {!!complaint.deadlineAt && (
              <>
                <View style={styles.separator} />
                <DetailRow icon="alarm-outline" label="Target Deadline" value={new Date(complaint.deadlineAt).toDateString()} />
              </>
            )}
          </View>

          <Text style={styles.sectionLabel}>Description</Text>
          <View style={styles.card}>
            <Text style={styles.descText}>{complaint.description}</Text>
            {!!complaint.resolutionSummary && (
              <View style={styles.outcomeBox}>
                <Text style={styles.outcomeTitle}>Resolution Summary</Text>
                <Text style={styles.outcomeText}>{complaint.resolutionSummary}</Text>
              </View>
            )}
            {!!complaint.rejectionReason && (
              <View style={[styles.outcomeBox, { borderLeftColor: COLORS.danger }]}>
                <Text style={[styles.outcomeTitle, { color: COLORS.danger }]}>Rejection Reason</Text>
                <Text style={styles.outcomeText}>{complaint.rejectionReason}</Text>
              </View>
            )}
          </View>

          {Array.isArray(complaint.attachments) && complaint.attachments.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>Attachments ({complaint.attachments.length})</Text>
              <View style={styles.card}>
                {complaint.attachments.map((att) => (
                  <TouchableOpacity
                    key={att.id}
                    style={styles.attachRow}
                    onPress={() => Linking.openURL(`${API_URL}${att.file_path}`)}
                  >
                    <Ionicons name={att.mime_type?.includes('pdf') ? 'document-text-outline' : 'image-outline'} size={18} color={COLORS.primary} />
                    <Text style={styles.attachName} numberOfLines={1}>{att.original_name}</Text>
                    <Ionicons name="open-outline" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          {/* Real Audit Trail Timeline */}
          <Text style={styles.sectionLabel}>Audit Timeline</Text>
          <View style={styles.card}>
            {(complaint.history || []).length === 0 ? (
              <Text style={styles.mutedText}>No history entries recorded yet.</Text>
            ) : (
              complaint.history.map((h, idx) => {
                const isLast = idx === complaint.history.length - 1;
                return (
                  <View key={h.id} style={styles.stepRow}>
                    <View style={styles.stepLeft}>
                      <View style={styles.stepNode}>
                        <Ionicons name="checkmark" size={11} color="#fff" />
                      </View>
                      {!isLast && <View style={styles.stepLine} />}
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>
                        {h.to_status ? `${h.action.replace(/_/g, ' ')} → ${h.to_status}` : h.action.replace(/_/g, ' ')}
                      </Text>
                      <Text style={styles.stepSubtitle}>
                        {h.actor_name} ({h.actor_role}) • {new Date(h.created_at).toLocaleString()}
                      </Text>
                      {!!h.remarks && <Text style={styles.stepDesc}>{h.remarks}</Text>}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Responses Thread */}
          <Text style={styles.sectionLabel}>Updates & Responses</Text>
          <View style={styles.card}>
            {(complaint.responses || []).length === 0 ? (
              <Text style={styles.mutedText}>No responses yet.</Text>
            ) : (
              complaint.responses.map((r) => (
                <View key={r.id} style={[styles.msgBubble, r.responder_role === 'student' && styles.msgBubbleMine]}>
                  <View style={styles.msgHeader}>
                    <Text style={styles.msgSender}>{r.responder_name || r.responder_role}</Text>
                    <Text style={styles.msgTime}>{new Date(r.created_at).toLocaleString()}</Text>
                  </View>
                  <Text style={styles.msgBody}>{r.message}</Text>
                </View>
              ))
            )}

            <View style={styles.replyRow}>
              <TextInput
                style={styles.replyInput}
                placeholder="Write a follow-up message..."
                placeholderTextColor={COLORS.placeholder}
                value={replyText}
                onChangeText={setReplyText}
                multiline
              />
              <TouchableOpacity
                style={[styles.replyBtn, (!replyText.trim() || sendingReply) && { opacity: 0.5 }]}
                onPress={handleSendReply}
                disabled={!replyText.trim() || sendingReply}
              >
                {sendingReply ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={16} color="#fff" />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Post-Resolution Feedback */}
          {isResolvedOrClosed && (
            <>
              <Text style={styles.sectionLabel}>Resolution Feedback</Text>
              <View style={[styles.card, styles.feedbackCard]}>
                <Text style={styles.feedbackTitle}>{feedback ? 'Your Submitted Rating' : 'Rate Resolution Quality'}</Text>
                <View style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity key={star} disabled={!!feedback} onPress={() => setRating(star)} style={{ padding: 4 }}>
                      <Ionicons name={star <= rating ? 'star' : 'star-outline'} size={30} color={COLORS.warning} />
                    </TouchableOpacity>
                  ))}
                </View>
                {feedback ? (
                  feedback.comments ? <Text style={styles.feedbackComment}>"{feedback.comments}"</Text> : null
                ) : (
                  <>
                    <TextInput
                      style={styles.commentInput}
                      placeholder="Optional comments..."
                      placeholderTextColor={COLORS.placeholder}
                      value={comments}
                      onChangeText={setComments}
                      multiline
                    />
                    <TouchableOpacity style={styles.submitFeedbackBtn} onPress={handleSubmitFeedback} disabled={submittingFeedback}>
                      {submittingFeedback ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Submit Feedback</Text>}
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Edit Modal */}
      <Modal visible={editModal} transparent animationType="slide" onRequestClose={() => setEditModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Edit Complaint</Text>
            <TextInput style={styles.modalInput} value={editTitle} onChangeText={setEditTitle} placeholder="Title" placeholderTextColor={COLORS.placeholder} />
            <TextInput style={[styles.modalInput, { minHeight: 90, textAlignVertical: 'top' }]} value={editDesc} onChangeText={setEditDesc} placeholder="Description" placeholderTextColor={COLORS.placeholder} multiline />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setEditModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleSaveEdit} disabled={savingEdit}>
                {savingEdit ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reopen Modal */}
      <Modal visible={reopenModal} transparent animationType="slide" onRequestClose={() => setReopenModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Reopen Complaint</Text>
            <Text style={styles.modalSub}>Explain why this issue needs further attention:</Text>
            <TextInput
              style={[styles.modalInput, { minHeight: 90, textAlignVertical: 'top' }]}
              value={reopenReason}
              onChangeText={setReopenReason}
              placeholder="Reason for reopening..."
              placeholderTextColor={COLORS.placeholder}
              multiline
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setReopenModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalConfirm, { backgroundColor: COLORS.warning }]} onPress={handleReopen} disabled={reopening}>
                {reopening ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Reopen Complaint</Text>}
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
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errText: { color: COLORS.danger, fontSize: 16, fontWeight: '700', marginTop: 12, marginBottom: 16 },
  backFallbackBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  date: { fontSize: 12, color: COLORS.textMuted, marginBottom: 12 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  anonTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    backgroundColor: COLORS.purpleSoft,
  },
  anonTagText: { color: COLORS.purple, fontSize: 10, fontWeight: '700' },
  studentActionRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    borderRadius: 10,
    paddingVertical: 10,
  },
  editBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  withdrawBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  withdrawBtnText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 10,
    paddingVertical: 11,
    marginBottom: 16,
  },
  reopenBtnText: { color: COLORS.warning, fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 18,
  },
  separator: { height: 1, backgroundColor: COLORS.border, marginVertical: 10 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailLeft: { flexDirection: 'row', alignItems: 'center' },
  detailLabel: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  detailValue: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '700', flex: 1, textAlign: 'right', marginLeft: 10 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  descText: { fontSize: 14, color: '#d1d5db', lineHeight: 21 },
  outcomeBox: {
    marginTop: 12,
    padding: 10,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.success,
    borderRadius: 8,
  },
  outcomeTitle: { color: COLORS.success, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  outcomeText: { color: COLORS.textPrimary, fontSize: 13 },
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  attachName: { flex: 1, color: COLORS.textPrimary, fontSize: 13 },
  mutedText: { color: COLORS.textMuted, fontSize: 13 },
  stepRow: { flexDirection: 'row', minHeight: 56 },
  stepLeft: { alignItems: 'center', marginRight: 12 },
  stepNode: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepLine: { width: 2, flex: 1, backgroundColor: 'rgba(99,102,241,0.35)', marginVertical: 2 },
  stepContent: { flex: 1, paddingBottom: 14 },
  stepTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  stepSubtitle: { fontSize: 11, color: COLORS.primary, marginTop: 2 },
  stepDesc: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  msgBubble: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.adminAccent,
  },
  msgBubbleMine: { borderLeftColor: COLORS.primary },
  msgHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  msgSender: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  msgTime: { fontSize: 10, color: COLORS.textMuted },
  msgBody: { fontSize: 13, color: '#d1d5db' },
  replyRow: { flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'flex-end' },
  replyInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    maxHeight: 90,
  },
  replyBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedbackCard: { borderColor: 'rgba(245,158,11,0.3)' },
  feedbackTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 10 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 12 },
  feedbackComment: { color: '#d1d5db', fontStyle: 'italic', textAlign: 'center' },
  commentInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.textPrimary,
    padding: 10,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  submitFeedbackBtn: { backgroundColor: COLORS.warning, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 8 },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12 },
  modalInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.textPrimary,
    padding: 12,
    marginBottom: 12,
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCancel: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  modalConfirm: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
});
