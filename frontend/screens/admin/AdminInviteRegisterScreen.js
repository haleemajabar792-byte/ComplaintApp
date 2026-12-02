import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/apiClient';
import { ErrorBanner } from '../../components/StateViews';
import { COLORS } from '../../theme/theme';

export default function AdminInviteRegisterScreen({ navigation }) {
  const { registerWithInvite } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async () => {
    if (!inviteCode.trim() || !name.trim() || !email.trim() || password.length < 8) {
      setErrorMsg('Invite code, name, email, and password (min 8 chars) are required.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      await registerWithInvite({
        inviteCode: inviteCode.trim(),
        name: name.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password,
      });
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Invite registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.title}>Staff Account Activation</Text>
          <Text style={styles.subtitle}>Use a Super-Admin invite code to activate your Admin or HOD account.</Text>

          <ErrorBanner message={errorMsg} />

          <Text style={styles.label}>Invite Code *</Text>
          <TextInput style={styles.input} value={inviteCode} onChangeText={setInviteCode} placeholder="INV-XXXXXXXX" placeholderTextColor={COLORS.placeholder} autoCapitalize="characters" />

          <Text style={styles.label}>Full Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Dr. Tariq Mahmood" placeholderTextColor={COLORS.placeholder} />

          <Text style={styles.label}>Staff Email *</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="staff@instisolve.com" placeholderTextColor={COLORS.placeholder} keyboardType="email-address" autoCapitalize="none" />

          <Text style={styles.label}>Phone</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="03001234567" placeholderTextColor={COLORS.placeholder} keyboardType="phone-pad" />

          <Text style={styles.label}>Password (min 8 chars) *</Text>
          <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Strong password" placeholderTextColor={COLORS.placeholder} secureTextEntry />

          <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Activate Staff Account</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 36 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6, marginBottom: 22 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.textPrimary,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 14,
  },
  btn: { backgroundColor: COLORS.adminAccent, height: 52, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
