import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

export default function SettingsScreen({ navigation }) {
  const { user, logout } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const isSuperAdmin = user?.role === 'super_admin';

  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [inviteInfo, setInviteInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [pwModal, setPwModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setErrorMsg('');
      const [usersRes, logsRes] = await Promise.all([
        apiClient.get('/admin/users', { params: { limit: 15 } }),
        apiClient.get('/admin/audit-logs', { params: { limit: 15 } }),
      ]);
      setUsers(usersRes.data?.users || []);
      setAuditLogs(logsRes.data?.logs || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    }
  }, [isAdmin]);

  useFocusEffect(
    useCallback(() => {
      loadAdminData();
    }, [loadAdminData])
  );

  const toggleBlockUser = async (target) => {
    try {
      await apiClient.patch(`/admin/users/${target.id}`, {
        isBlocked: !target.isBlocked,
      });
      await loadAdminData();
    } catch (err) {
      Alert.alert('Action Failed', extractErrorMessage(err));
    }
  };

  const generateInvite = async (role = 'admin') => {
    try {
      const res = await apiClient.post('/admin/invites', { role });
      setInviteInfo(res.data?.data || null);
    } catch (err) {
      Alert.alert('Invite Failed', extractErrorMessage(err));
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 6 || newPassword !== confirmPassword) {
      Alert.alert('Validation', 'Enter current password and matching new passwords (min 6 chars).');
      return;
    }
    setSavingPw(true);
    try {
      await apiClient.post('/auth/change-password', { currentPassword, newPassword, confirmPassword });
      setPwModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Updated', 'Password changed. Please sign in again.', [{ text: 'OK', onPress: () => logout() }]);
    } catch (err) {
      Alert.alert('Error', extractErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Admin Settings & Audit</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <ErrorBanner message={errorMsg} onRetry={loadAdminData} />

        <View style={styles.card}>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <Text style={styles.roleText}>Role: {(user?.role || '').toUpperCase()}</Text>
        </View>

        <TouchableOpacity style={styles.btnPrimary} onPress={() => setPwModal(true)}>
          <Ionicons name="key-outline" size={18} color="#fff" />
          <Text style={styles.btnText}>Change Password</Text>
        </TouchableOpacity>

        {isSuperAdmin && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Super Admin Invite Codes</Text>
            <Text style={styles.subText}>Generate a one-time invite code to onboard a new Admin or Department Head.</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TouchableOpacity style={styles.inviteBtn} onPress={() => generateInvite('admin')}>
                <Text style={styles.inviteBtnText}>+ Admin Invite</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.inviteBtn} onPress={() => generateInvite('department_head')}>
                <Text style={styles.inviteBtnText}>+ HOD Invite</Text>
              </TouchableOpacity>
            </View>
            {inviteInfo && (
              <View style={styles.inviteBox}>
                <Text style={styles.inviteCode}>{inviteInfo.inviteCode}</Text>
                <Text style={styles.subText}>Role: {inviteInfo.role} • Expires in 48h</Text>
              </View>
            )}
          </View>
        )}

        {isAdmin && users.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>User Accounts ({users.length})</Text>
            {users.map((u) => (
              <View key={u.id} style={styles.rowItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{u.name} ({u.role})</Text>
                  <Text style={styles.rowSub}>{u.email}</Text>
                </View>
                {u.id !== user?.id && (
                  <TouchableOpacity
                    style={[styles.blockPill, u.isBlocked && { backgroundColor: COLORS.successSoft }]}
                    onPress={() => toggleBlockUser(u)}
                  >
                    <Text style={{ color: u.isBlocked ? COLORS.success : COLORS.danger, fontSize: 11, fontWeight: '700' }}>
                      {u.isBlocked ? 'Unblock' : 'Block'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {isAdmin && auditLogs.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Recent Activity / Audit Logs</Text>
            {auditLogs.map((log) => (
              <View key={log.id} style={styles.rowItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{log.action}</Text>
                  <Text style={styles.rowSub}>{log.actor_name || 'System'} • {new Date(log.created_at).toLocaleString()}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() =>
            Alert.alert('Sign Out', 'Sign out of Admin Portal?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
            ])
          }
        >
          <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={pwModal} transparent animationType="slide" onRequestClose={() => setPwModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Change Password</Text>
            <TextInput style={styles.input} placeholder="Current password" placeholderTextColor={COLORS.placeholder} value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
            <TextInput style={styles.input} placeholder="New password" placeholderTextColor={COLORS.placeholder} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
            <TextInput style={styles.input} placeholder="Confirm new password" placeholderTextColor={COLORS.placeholder} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPwModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleChangePassword} disabled={savingPw}>
                {savingPw ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Update</Text>}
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
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  scroll: { padding: 20, paddingBottom: 40 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 16, marginBottom: 16 },
  name: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  email: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  roleText: { fontSize: 11, color: COLORS.adminAccent, fontWeight: '700', marginTop: 6 },
  btnPrimary: { flexDirection: 'row', gap: 8, backgroundColor: COLORS.primary, paddingVertical: 13, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  btnText: { color: '#fff', fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 8 },
  subText: { fontSize: 12, color: COLORS.textSecondary },
  inviteBtn: { flex: 1, backgroundColor: COLORS.adminSoft, borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  inviteBtnText: { color: COLORS.adminAccent, fontWeight: '700', fontSize: 12 },
  inviteBox: { marginTop: 12, padding: 12, backgroundColor: COLORS.bg, borderRadius: 10, alignItems: 'center' },
  inviteCode: { color: COLORS.adminAccent, fontSize: 18, fontWeight: '800', letterSpacing: 2 },
  rowItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: COLORS.border },
  rowTitle: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '600' },
  rowSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  blockPill: { backgroundColor: COLORS.dangerSoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  logoutBtn: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.dangerSoft, borderWidth: 1, borderColor: 'rgba(239,68,68,0.25)', paddingVertical: 14, borderRadius: 14 },
  logoutText: { color: COLORS.danger, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 12 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, color: COLORS.textPrimary, padding: 12, marginBottom: 10 },
  cancelBtn: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  saveBtn: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
});
