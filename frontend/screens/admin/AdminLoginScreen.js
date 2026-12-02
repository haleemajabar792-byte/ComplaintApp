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

export default function AdminLoginScreen({ navigation }) {
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter your admin email and password.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      await loginAdmin(cleanEmail, password);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Admin login failed. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} disabled={loading}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.headerArea}>
            <View style={styles.adminBadge}>
              <Ionicons name="shield-checkmark-outline" size={13} color={COLORS.adminAccent} />
              <Text style={styles.adminBadgeText}>Admin & HOD Access</Text>
            </View>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-outline" size={30} color={COLORS.adminAccent} />
            </View>
            <Text style={styles.title}>Admin Portal</Text>
            <Text style={styles.subtitle}>Restricted to authorized administrators & department heads</Text>
          </View>

          <ErrorBanner message={errorMsg} />

          <Text style={styles.label}>Staff Email</Text>
          <View style={[styles.inputRow, focusedField === 'email' && styles.inputRowFocused]}>
            <Ionicons name="mail-outline" size={19} color={focusedField === 'email' ? COLORS.adminAccent : COLORS.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="admin@instisolve.com"
              placeholderTextColor={COLORS.placeholder}
              value={email}
              onChangeText={(v) => { setEmail(v); setErrorMsg(''); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
            />
          </View>

          <Text style={styles.label}>Password</Text>
          <View style={[styles.inputRow, focusedField === 'password' && styles.inputRowFocused]}>
            <Ionicons name="lock-closed-outline" size={19} color={focusedField === 'password' ? COLORS.adminAccent : COLORS.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor={COLORS.placeholder}
              value={password}
              onChangeText={(v) => { setPassword(v); setErrorMsg(''); }}
              secureTextEntry={!showPassword}
              editable={!loading}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
            />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleLogin} disabled={loading} activeOpacity={0.82}>
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="shield-checkmark-outline" size={17} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.btnText}>Sign In to Admin Portal</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.inviteLink} onPress={() => navigation.navigate('AdminInviteRegister')}>
            <Text style={styles.inviteLinkText}>Have a Super-Admin Invite Code? Activate Staff Account</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.studentLink} onPress={() => navigation.navigate('Login')} disabled={loading}>
            <Ionicons name="school-outline" size={15} color={COLORS.primary} style={{ marginRight: 6 }} />
            <Text style={styles.studentLinkText}>Go to Student Login</Text>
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
  },
  headerArea: { alignItems: 'center', marginTop: 12, marginBottom: 28 },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 14,
  },
  adminBadgeText: { color: COLORS.adminAccent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.adminSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6, textAlign: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 7 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 16,
  },
  inputRowFocused: { borderColor: COLORS.adminAccent, backgroundColor: 'rgba(245,158,11,0.06)' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  eyeBtn: { paddingLeft: 8 },
  btn: {
    flexDirection: 'row',
    backgroundColor: COLORS.adminAccent,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  inviteLink: { alignItems: 'center', marginTop: 18 },
  inviteLinkText: { color: COLORS.adminAccent, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  studentLink: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 22 },
  studentLinkText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
});
