import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

export default function DepartmentsScreen() {
  const { user } = useAuth();
  const canManage = ['admin', 'super_admin'].includes(user?.role);

  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [officeLocation, setOfficeLocation] = useState('');
  const [headName, setHeadName] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchDepartments = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await apiClient.get('/departments');
      setDepartments(res.data?.departments || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load departments.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchDepartments();
    }, [fetchDepartments])
  );

  const openCreate = () => {
    setEditingDept(null);
    setName('');
    setCode('');
    setContactEmail('');
    setOfficeLocation('');
    setHeadName('');
    setModalVisible(true);
  };

  const openEdit = (dept) => {
    setEditingDept(dept);
    setName(dept.name || '');
    setCode(dept.code || '');
    setContactEmail(dept.contact_email || '');
    setOfficeLocation(dept.office_location || '');
    setHeadName(dept.head_name || '');
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !code.trim() || !contactEmail.trim()) {
      Alert.alert('Required', 'Name, Code, and Contact Email are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        contactEmail: contactEmail.trim().toLowerCase(),
        officeLocation: officeLocation.trim(),
        headName: headName.trim(),
      };
      if (editingDept) {
        await apiClient.put(`/admin/departments/${editingDept.id}`, payload);
      } else {
        await apiClient.post('/admin/departments', payload);
      }
      setModalVisible(false);
      await fetchDepartments();
    } catch (err) {
      Alert.alert('Save Failed', extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={styles.header}>
        <Text style={styles.title}>Departments</Text>
        {canManage && (
          <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <ErrorBanner message={errorMsg} onRetry={fetchDepartments} />
      </View>

      {loading ? (
        <LoadingState message="Loading departments..." color={COLORS.adminAccent} />
      ) : departments.length === 0 ? (
        <EmptyState title="No departments" subtitle="Add a department to route complaints." />
      ) : (
        <FlatList
          data={departments}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchDepartments(); }} tintColor={COLORS.adminAccent} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.codePill}>
                  <Text style={styles.codeText}>{item.code}</Text>
                </View>
                <Text style={styles.countText}>{item.complaint_count || 0} complaints</Text>
              </View>
              <Text style={styles.deptName}>{item.name}</Text>
              {!!item.head_name && <Text style={styles.meta}>Head: {item.head_name}</Text>}
              <Text style={styles.meta}>Email: {item.contact_email}</Text>
              {!!item.office_location && <Text style={styles.meta}>Office: {item.office_location}</Text>}

              {canManage && (
                <TouchableOpacity style={styles.editRowBtn} onPress={() => openEdit(item)}>
                  <Ionicons name="create-outline" size={14} color={COLORS.adminAccent} />
                  <Text style={styles.editRowText}>Edit Department</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{editingDept ? 'Edit Department' : 'New Department'}</Text>
            <TextInput style={styles.input} placeholder="Department Name *" placeholderTextColor={COLORS.placeholder} value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Short Code (e.g. IT, EXAM) *" placeholderTextColor={COLORS.placeholder} value={code} onChangeText={setCode} autoCapitalize="characters" />
            <TextInput style={styles.input} placeholder="Contact Email *" placeholderTextColor={COLORS.placeholder} value={contactEmail} onChangeText={setContactEmail} keyboardType="email-address" autoCapitalize="none" />
            <TextInput style={styles.input} placeholder="Department Head Name" placeholderTextColor={COLORS.placeholder} value={headName} onChangeText={setHeadName} />
            <TextInput style={styles.input} placeholder="Office Location" placeholderTextColor={COLORS.placeholder} value={officeLocation} onChangeText={setOfficeLocation} />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text>}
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.adminAccent, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  codePill: { backgroundColor: COLORS.adminSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  codeText: { color: COLORS.adminAccent, fontSize: 11, fontWeight: '800' },
  countText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  deptName: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  editRowBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, alignSelf: 'flex-start' },
  editRowText: { color: COLORS.adminAccent, fontSize: 12, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.surfaceElevated, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 22, paddingBottom: 32 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 14 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, color: COLORS.textPrimary, padding: 12, marginBottom: 10 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.surface, justifyContent: 'center', alignItems: 'center' },
  saveBtn: { flex: 1, height: 46, borderRadius: 10, backgroundColor: COLORS.adminAccent, justifyContent: 'center', alignItems: 'center' },
});
