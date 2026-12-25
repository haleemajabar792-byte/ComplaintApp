import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { LoadingState, ErrorBanner } from '../components/StateViews';
import { COLORS, INSTITUTES, PRIORITY_CONFIG } from '../theme/theme';

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export default function SubmitComplaintScreen({ navigation }) {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [institute, setInstitute] = useState(user?.institute || '');
  const [priority, setPriority] = useState('Medium');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachments, setAttachments] = useState([]);

  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadMetadata = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [catRes, deptRes] = await Promise.all([
        apiClient.get('/categories'),
        apiClient.get('/departments'),
      ]);
      setCategories(catRes.data?.categories || []);
      setDepartments(deptRes.data?.departments || []);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to load categories and departments.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, []);

  const pickImage = async () => {
    if (attachments.length >= 5) {
      Alert.alert('Limit Reached', 'Maximum 5 attachments allowed.');
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow photo library access to attach images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets?.length) {
      const asset = res.assets[0];
      const name = asset.fileName || `photo_${Date.now()}.jpg`;
      setAttachments((prev) => [
        ...prev,
        { uri: asset.uri, name, type: asset.mimeType || 'image/jpeg' },
      ]);
    }
  };

  const pickPdf = async () => {
    if (attachments.length >= 5) {
      Alert.alert('Limit Reached', 'Maximum 5 attachments allowed.');
      return;
    }
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled && res.assets?.length) {
      const asset = res.assets[0];
      setAttachments((prev) => [
        ...prev,
        { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/pdf' },
      ]);
    }
  };

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (title.trim().length < 5) {
      setErrorMsg('Complaint title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg('Please provide at least 10 characters in the description.');
      return;
    }
    if (!categoryId) {
      setErrorMsg('Please select a category.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      formData.append('categoryId', String(categoryId));
      if (departmentId) formData.append('departmentId', String(departmentId));
      if (institute) formData.append('institute', institute);
      formData.append('priority', priority);
      formData.append('isAnonymous', isAnonymous ? 'true' : 'false');

      attachments.forEach((file) => {
        formData.append('attachments', {
          uri: file.uri,
          name: file.name,
          type: file.type,
        });
      });

      const res = await apiClient.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        transformRequest: (data) => data,
        timeout: 20000,
      });

      const created = res.data?.complaint;
      setTitle('');
      setDescription('');
      setCategoryId('');
      setDepartmentId('');
      setPriority('Medium');
      setIsAnonymous(false);
      setAttachments([]);

      Alert.alert(
        'Complaint Submitted',
        `Complaint ${created?.ticketNumber || ''} submitted successfully.`,
        [
          {
            text: 'View Complaint',
            onPress: () => navigation.navigate('ComplaintDetail', { complaintId: created?.id, complaint: created }),
          },
          { text: 'OK' },
        ]
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Failed to submit complaint.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingState message="Loading complaint form..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Submit New Complaint</Text>
          <Text style={styles.subtitle}>Provide clear details so administration can route and resolve quickly.</Text>

          <ErrorBanner message={errorMsg} onRetry={categories.length === 0 ? loadMetadata : undefined} />

          <Text style={styles.label}>Title *</Text>
          <TextInput
            style={styles.input}
            placeholder="Brief summary of the issue (min 5 chars)"
            placeholderTextColor={COLORS.placeholder}
            value={title}
            onChangeText={setTitle}
            editable={!submitting}
          />

          <Text style={styles.label}>Description *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe what happened, location/room number, and impact..."
            placeholderTextColor={COLORS.placeholder}
            value={description}
            onChangeText={setDescription}
            multiline
            editable={!submitting}
          />

          <Text style={styles.label}>Priority *</Text>
          <View style={styles.priorityRow}>
            {PRIORITIES.map((p) => {
              const active = priority === p;
              const pColor = PRIORITY_CONFIG[p].color;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.priorityChip, active && { backgroundColor: pColor + '22', borderColor: pColor }]}
                  onPress={() => setPriority(p)}
                  disabled={submitting}
                >
                  <Text style={[styles.priorityText, active && { color: pColor }]}>{p}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Category *</Text>
          <View style={styles.pickerContainer}>
            <Picker selectedValue={categoryId} onValueChange={setCategoryId} style={styles.picker} dropdownIconColor={COLORS.textSecondary}>
              <Picker.Item label="Select category..." value="" color={COLORS.textMuted} />
              {categories.map((cat) => (
                <Picker.Item key={cat.id} label={cat.name} value={String(cat.id)} color="#111827" />
              ))}
            </Picker>
          </View>

          <Text style={styles.label}>Target Department (Optional)</Text>
          <View style={styles.pickerContainer}>
            <Picker selectedValue={departmentId} onValueChange={setDepartmentId} style={styles.picker} dropdownIconColor={COLORS.textSecondary}>
              <Picker.Item label="Auto-route by category / Admin triage" value="" color={COLORS.textMuted} />
              {departments.map((dept) => (
                <Picker.Item key={dept.id} label={dept.name} value={String(dept.id)} color="#111827" />
              ))}
            </Picker>
          </View>

          <Text style={styles.label}>Campus / Institute</Text>
          <View style={styles.pickerContainer}>
            <Picker selectedValue={institute} onValueChange={setInstitute} style={styles.picker} dropdownIconColor={COLORS.textSecondary}>
              <Picker.Item label="Select institute..." value="" color={COLORS.textMuted} />
              {INSTITUTES.map((inst) => (
                <Picker.Item key={inst} label={inst} value={inst} color="#111827" />
              ))}
            </Picker>
          </View>

          <Text style={styles.label}>Evidence Attachments (Images / PDF, max 5)</Text>
          <View style={styles.attachBtnRow}>
            <TouchableOpacity style={styles.attachBtn} onPress={pickImage} disabled={submitting}>
              <Ionicons name="image-outline" size={18} color={COLORS.primary} />
              <Text style={styles.attachBtnText}>Add Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.attachBtn} onPress={pickPdf} disabled={submitting}>
              <Ionicons name="document-attach-outline" size={18} color={COLORS.primary} />
              <Text style={styles.attachBtnText}>Add PDF/File</Text>
            </TouchableOpacity>
          </View>

          {attachments.map((file, idx) => (
            <View key={`${file.name}-${idx}`} style={styles.fileChip}>
              <Ionicons name={file.type?.includes('pdf') ? 'document-text-outline' : 'image-outline'} size={16} color={COLORS.textSecondary} />
              <Text style={styles.fileChipName} numberOfLines={1}>{file.name}</Text>
              <TouchableOpacity onPress={() => removeAttachment(idx)}>
                <Ionicons name="close-circle" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ))}

          <View style={styles.anonRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.anonTitle}>Submit Anonymously</Text>
              <Text style={styles.anonSub}>Hide your name & roll number from department/admin reviewers</Text>
            </View>
            <Switch
              value={isAnonymous}
              onValueChange={setIsAnonymous}
              trackColor={{ false: '#1f2937', true: COLORS.primarySoft }}
              thumbColor={isAnonymous ? COLORS.primary : COLORS.textMuted}
            />
          </View>

          <TouchableOpacity style={[styles.submitBtn, submitting && styles.disabled]} onPress={handleSubmit} disabled={submitting}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Submit Complaint</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4, marginBottom: 18 },
  label: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface,
    color: COLORS.textPrimary,
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  priorityRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  priorityChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  priorityText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  pickerContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  picker: { color: COLORS.textPrimary },
  attachBtnRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  attachBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    borderRadius: 10,
    paddingVertical: 11,
  },
  attachBtnText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  fileChipName: { flex: 1, color: COLORS.textPrimary, fontSize: 12 },
  anonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 12,
  },
  anonTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '700' },
  anonSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  submitBtn: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  disabled: { opacity: 0.6 },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
