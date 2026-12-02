import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/StateViews';
import { COLORS } from '../theme/theme';

export default function VerifyEmailScreen({ navigation, route }) {
  const { user, refreshProfile } = useAuth();
  const initialEmail = route.params?.email || user?.email || '';
  const initialDevOtp = route.params?.devOtp || null;

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState(initialDevOtp);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = async () => {
    if (!email.trim() || otp.trim().length !== 6) {
      setErrorMsg('Enter your email and the 6-digit verification code.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      await apiClient.post('/auth/verify-email', {
        email: email.toLowerCase().trim(),
        otp: otp.trim(),
      });
      if (user) {
        await refreshProfile();
        Alert.alert('Email Verified', 'Your email is now verified!', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Email Verified', 'Your account is verified. Please sign in to continue.', [
          { text: 'Sign In', onPress: () => navigation.navigate('Login') },
        ]);
      }
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Verification failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim()) {
      setErrorMsg('Enter your email address first.');
      return;
    }
    setResending(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post('/auth/resend-verification', {
        email: email.toLowerCase().trim(),
      });
      if (res.data?.devOtp) {
        setDevOtpHint(res.data.devOtp);
      }
      Alert.alert('Code Sent', 'A new 6-digit verification code has been issued.');
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Could not resend code.'));
    } finally {
      setResending(false);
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

          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="mail-open-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Verify Your Email</Text>
            <Text style={styles.subtitle}>Enter the 6-digit OTP sent to your email address.</Text>
          </View>

          {!!devOtpHint && (
            <View style={styles.devBanner}>
              <Ionicons name="information-circle-outline" size={18} color={COLORS.info} />
              <Text style={styles.devText}>Dev SMTP Mode — Verification Code: {devOtpHint}</Text>
            </View>
          )}

          <ErrorBanner message={errorMsg} />

          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@student.edu"
            placeholderTextColor={COLORS.placeholder}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
          />

          <Text style={styles.label}>6-Digit Verification Code</Text>
          <TextInput
            style={[styles.input, styles.otpInput]}
            value={otp}
            onChangeText={setOtp}
            placeholder="000000"
            placeholderTextColor={COLORS.placeholder}
            keyboardType="number-pad"
            maxLength={6}
            editable={!loading}
          />

          <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleVerify} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify Email</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryBtn} onPress={handleResend} disabled={resending}>
            {resending ? (
              <ActivityIndicator color={COLORS.primary} size="small" />
            ) : (
              <Text style={styles.secondaryText}>Resend Verification Code</Text>
            )}
          </TouchableOpacity>

          {!user && (
            <TouchableOpacity style={styles.skipBtn} onPress={() => navigation.navigate('Login')}>
              <Text style={styles.skipText}>Back to Sign In</Text>
            </TouchableOpacity>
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
  header: { alignItems: 'center', marginTop: 16, marginBottom: 24 },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6, textAlign: 'center' },
  devBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.3)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  devText: { color: '#93c5fd', fontSize: 13, fontWeight: '600', flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.textPrimary,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 16,
  },
  otpInput: { fontSize: 20, fontWeight: '800', letterSpacing: 6, textAlign: 'center' },
  btn: { backgroundColor: COLORS.primary, height: 50, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: { alignItems: 'center', marginTop: 18 },
  secondaryText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
  skipBtn: { alignItems: 'center', marginTop: 18 },
  skipText: { color: COLORS.textMuted, fontSize: 13 },
});
