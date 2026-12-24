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
import { useAuth } from '../context/AuthContext';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { API_BASE_URL } from '../config/api';
import { ErrorBanner } from '../components/StateViews';
import { COLORS } from '../theme/theme';

export default function LoginScreen({ navigation }) {
  const { loginStudent } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [serverStatus, setServerStatus] = useState(null);
  const [checkingServer, setCheckingServer] = useState(false);

  const handleServerCheck = async () => {
    setCheckingServer(true);
    const url = `${API_BASE_URL}/health`;
    try {
      const res = await apiClient.get('/health');
      setServerStatus({
        ok: true,
        text: `OK (${url}) — status: ${res.data?.status || 'ok'}, db: ${res.data?.db || res.data?.database || 'connected'}`,
      });
    } catch (error) {
      setServerStatus({
        ok: false,
        text: `FAIL (${url}) — ${extractErrorMessage(error)}`,
      });
    } finally {
      setCheckingServer(false);
    }
  };

  const handleLogin = async () => {
    const cleanedEmail = email.toLowerCase().trim();
    if (!cleanedEmail || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      await loginStudent(cleanedEmail, password);
    } catch (error) {
      setErrorMsg(extractErrorMessage(error, 'Login failed. Please check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('Welcome')}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.headerArea}>
            <View style={styles.iconCircle}>
              <Ionicons name="lock-open-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Student Sign In</Text>
            <Text style={styles.subtitle}>Access your InstiSolve complaint portal</Text>
          </View>

          <ErrorBanner message={errorMsg} />

          <Text style={styles.label}>Email Address</Text>
          <View style={[styles.inputRow, focusedField === 'email' && styles.inputRowFocused]}>
            <Ionicons name="mail-outline" size={19} color={focusedField === 'email' ? COLORS.primary : COLORS.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="hassan@student.edu"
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
            <Ionicons name="lock-closed-outline" size={19} color={focusedField === 'password' ? COLORS.primary : COLORS.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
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

          <View style={styles.utilityRow}>
            <TouchableOpacity onPress={() => navigation.navigate('VerifyEmail', { email: email.trim() })}>
              <Text style={styles.utilityLink}>Verify Email</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
              <Text style={styles.utilityLink}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.82}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.btnText}>Sign In</Text>}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          <TouchableOpacity style={styles.registerBtn} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.registerText}>Don't have an account? </Text>
            <Text style={styles.registerTextBold}>Sign Up</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.adminLink}
            onPress={() => navigation.navigate('AdminLogin')}
            disabled={loading}
          >
            <Ionicons name="shield-outline" size={14} color={COLORS.adminAccent} />
            <Text style={styles.adminLinkText}>Admin / Dept Head? Sign in here</Text>
          </TouchableOpacity>

          {typeof __DEV__ !== 'undefined' && __DEV__ && (
            <View style={styles.serverCheckWrap}>
              <TouchableOpacity
                style={styles.serverCheckBtn}
                onPress={handleServerCheck}
                disabled={checkingServer}
              >
                {checkingServer ? (
                  <ActivityIndicator size="small" color={COLORS.textSecondary} />
                ) : (
                  <>
                    <Ionicons name="pulse-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={styles.serverCheckBtnText}>Server Check (DEV)</Text>
                  </>
                )}
              </TouchableOpacity>
              {serverStatus && (
                <Text style={[styles.serverCheckResult, { color: serverStatus.ok ? COLORS.success : '#fca5a5' }]}>
                  {serverStatus.text}
                </Text>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32 },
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
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 7, marginTop: 4 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 14,
  },
  inputRowFocused: { borderColor: COLORS.primary, backgroundColor: 'rgba(99,102,241,0.06)' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  eyeBtn: { paddingLeft: 8 },
  utilityRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  utilityLink: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  btn: {
    backgroundColor: COLORS.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 22 },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { color: COLORS.textMuted, marginHorizontal: 12, fontSize: 13 },
  registerBtn: { flexDirection: 'row', justifyContent: 'center' },
  registerText: { color: COLORS.textSecondary, fontSize: 14 },
  registerTextBold: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  adminLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18 },
  adminLinkText: { color: COLORS.adminAccent, fontSize: 13, fontWeight: '600' },
  serverCheckWrap: { marginTop: 20, alignItems: 'center' },
  serverCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  serverCheckBtnText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  serverCheckResult: { fontSize: 11, textAlign: 'center', marginTop: 8, lineHeight: 16 },
});
