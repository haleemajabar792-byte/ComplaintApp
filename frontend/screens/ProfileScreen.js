import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Switch,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/theme';

function ProfileField({ icon, label, value, onChangeText, editable, keyboardType, placeholder }) {
  return (
    <View style={styles.fieldContainer}>
      <View style={styles.fieldLabel}>
        <Ionicons name={icon} size={15} color={COLORS.textMuted} style={{ marginRight: 6 }} />
        <Text style={styles.fieldLabelText}>{label}</Text>
      </View>
      {editable ? (
        <TextInput
          style={styles.fieldInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder || label}
          placeholderTextColor={COLORS.placeholder}
          keyboardType={keyboardType || 'default'}
        />
      ) : (
        <Text style={styles.fieldValue}>{value || '—'}</Text>
      )}
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user, refreshProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [program, setProgram] = useState(user?.program || '');
  const [semester, setSemester] = useState(user?.semester || '');
  const [notifyPush, setNotifyPush] = useState(user?.notifyPush ?? true);
  const [notifyEmail, setNotifyEmail] = useState(user?.notifyEmail ?? true);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Change password modal
  const [pwModal, setPwModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setProgram(user?.program || '');
    setSemester(user?.semester || '');
    setNotifyPush(user?.notifyPush ?? true);
    setNotifyEmail(user?.notifyEmail ?? true);
  }, [user]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Full name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.put('/auth/profile', {
        name: name.trim(),
        phone: phone.trim(),
        program: program.trim(),
        semester: semester.trim(),
      });
      await refreshProfile();
      setIsEditing(false);
      Alert.alert('Saved', 'Profile updated successfully.');
    } catch (err) {
      Alert.alert('Update Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const togglePreference = async (field, nextVal) => {
    if (field === 'notifyPush') setNotifyPush(nextVal);
    if (field === 'notifyEmail') setNotifyEmail(nextVal);
    try {
      await apiClient.put('/auth/profile', { [field]: nextVal });
      await refreshProfile();
    } catch (err) {
      Alert.alert('Error', extractErrorMessage(err));
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 6) {
      Alert.alert('Validation', 'Enter current password and new password (min 6 chars).');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation', 'New passwords do not match.');
      return;
    }
    setChangingPw(true);
    try {
      await apiClient.post('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPwModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Password Changed', 'Please sign in again with your new password.', [
        { text: 'OK', onPress: () => logout() },
      ]);
    } catch (err) {
      Alert.alert('Error', extractErrorMessage(err));
    } finally {
      setChangingPw(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.nameText}>{user?.name}</Text>
          <Text style={styles.emailText}>{user?.email}</Text>

          <View style={styles.badgesRow}>
            {!!user?.rollNumber && (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{user.rollNumber}</Text>
              </View>
            )}
            <TouchableOpacity
              style={[styles.pill, user?.emailVerified ? styles.pillSuccess : styles.pillWarn]}
              disabled={Boolean(user?.emailVerified)}
              onPress={() => navigation.navigate('VerifyEmail', { email: user?.email })}
            >
              <Ionicons
                name={user?.emailVerified ? 'checkmark-circle' : 'alert-circle-outline'}
                size={13}
                color={user?.emailVerified ? COLORS.success : COLORS.warning}
              />
              <Text style={[styles.pillText, { color: user?.emailVerified ? COLORS.success : COLORS.warning }]}>
                {user?.emailVerified ? 'Verified' : 'Verify Email'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Academic & Contact Info</Text>
            {!isEditing && (
              <TouchableOpacity onPress={() => setIsEditing(true)} style={styles.editBtn}>
                <Ionicons name="create-outline" size={15} color={COLORS.primary} />
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>

          <ProfileField icon="person-outline" label="Full Name" value={name} onChangeText={setName} editable={isEditing} />
          <ProfileField icon="call-outline" label="Phone" value={phone} onChangeText={setPhone} editable={isEditing} keyboardType="phone-pad" />
          <ProfileField icon="business-outline" label="Institute" value={user?.institute} editable={false} />
          <ProfileField icon="school-outline" label="Program" value={program} onChangeText={setProgram} editable={isEditing} />
          <ProfileField icon="calendar-outline" label="Semester" value={semester} onChangeText={setSemester} editable={isEditing} />

          {isEditing && (
            <View style={styles.editActions}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.primary }]} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.actionText}>Save Changes</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.cancelBtn]} onPress={() => setIsEditing(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Notification Preferences</Text>
          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>Push Notifications</Text>
              <Text style={styles.prefSub}>Receive instant device alerts</Text>
            </View>
            <Switch
              value={notifyPush}
              onValueChange={(v) => togglePreference('notifyPush', v)}
              trackColor={{ false: '#1f2937', true: COLORS.primarySoft }}
              thumbColor={notifyPush ? COLORS.primary : COLORS.textMuted}
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>Email Notifications</Text>
              <Text style={styles.prefSub}>Receive status updates via email</Text>
            </View>
            <Switch
              value={notifyEmail}
              onValueChange={(v) => togglePreference('notifyEmail', v)}
              trackColor={{ false: '#1f2937', true: COLORS.primarySoft }}
              thumbColor={notifyEmail ? COLORS.primary : COLORS.textMuted}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.securityBtn} onPress={() => setPwModal(true)}>
          <Ionicons name="key-outline" size={18} color={COLORS.primary} />
          <Text style={styles.securityBtnText}>Change Password</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={pwModal} transparent animationType="slide" onRequestClose={() => setPwModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Change Password</Text>
            <TextInput style={styles.modalInput} placeholder="Current password" placeholderTextColor={COLORS.placeholder} value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry />
            <TextInput style={styles.modalInput} placeholder="New password (min 6 chars)" placeholderTextColor={COLORS.placeholder} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
            <TextInput style={styles.modalInput} placeholder="Confirm new password" placeholderTextColor={COLORS.placeholder} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
            <View style={styles.editActions}>
              <TouchableOpacity style={[styles.actionBtn, styles.cancelBtn]} onPress={() => setPwModal(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.primary }]} onPress={handleChangePassword} disabled={changingPw}>
                {changingPw ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>Update</Text>}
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
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  profileHeader: { alignItems: 'center', paddingVertical: 22 },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 28, fontWeight: '800', color: '#fff' },
  nameText: { fontSize: 21, fontWeight: '800', color: COLORS.textPrimary },
  emailText: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 10 },
  badgesRow: { flexDirection: 'row', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: COLORS.primarySoft,
  },
  pillSuccess: { backgroundColor: COLORS.successSoft },
  pillWarn: { backgroundColor: COLORS.warningSoft },
  pillText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  editBtnText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  fieldContainer: { marginBottom: 12 },
  fieldLabel: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  fieldLabelText: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  fieldValue: { fontSize: 14, color: COLORS.textPrimary, fontWeight: '500' },
  fieldInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
    color: COLORS.textPrimary,
    paddingHorizontal: 12,
    height: 42,
  },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  actionBtn: { flex: 1, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  cancelBtn: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: COLORS.border },
  actionText: { color: '#fff', fontWeight: '700' },
  prefRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  prefLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' },
  prefSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.border },
  securityBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  securityBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
    borderRadius: 14,
    paddingVertical: 14,
  },
  logoutText: { color: COLORS.danger, fontSize: 14, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 14 },
  modalInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.textPrimary,
    padding: 12,
    marginBottom: 12,
  },
});
