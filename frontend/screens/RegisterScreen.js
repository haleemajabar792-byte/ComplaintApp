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
import { Picker } from '@react-native-picker/picker';
import apiClient, { extractErrorMessage } from '../services/apiClient';
import { ErrorBanner } from '../components/StateViews';
import { COLORS, INSTITUTES } from '../theme/theme';

function InputField({ icon, label, value, onChangeText, placeholder, keyboardType, secureTextEntry, autoCapitalize = 'none', editable = true }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 13 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, focused && styles.inputRowFocused]}>
        <Ionicons name={icon} size={18} color={focused ? COLORS.primary : COLORS.textMuted} style={styles.inputIcon} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType || 'default'}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
  );
}

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [institute, setInstitute] = useState('');
  const [program, setProgram] = useState('');
  const [semester, setSemester] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !rollNumber.trim() || !email.trim() || !phone.trim() || !institute || !program.trim() || !semester.trim() || !password) {
      setErrorMsg('Please fill in all required registration fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const cleanedEmail = email.toLowerCase().trim();
      const res = await apiClient.post('/auth/register', {
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        email: cleanedEmail,
        phone: phone.trim(),
        institute,
        program: program.trim(),
        semester: semester.trim(),
        password,
        confirmPassword,
      });

      navigation.navigate('VerifyEmail', {
        email: cleanedEmail,
        devOtp: res.data?.devOtp || null,
        fromRegister: true,
      });
    } catch (error) {
      setErrorMsg(extractErrorMessage(error, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('Login')}>
            <Ionicons name="arrow-back" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.headerArea}>
            <View style={styles.iconCircle}>
              <Ionicons name="person-add-outline" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>Student Registration</Text>
            <Text style={styles.subtitle}>Create your verified university account</Text>
          </View>

          <ErrorBanner message={errorMsg} />

          <InputField icon="person-outline" label="Full Name *" value={name} onChangeText={setName} placeholder="Hassan Ali" autoCapitalize="words" editable={!loading} />
          <InputField icon="id-card-outline" label="Roll / Registration No. *" value={rollNumber} onChangeText={setRollNumber} placeholder="2024-SE-001" autoCapitalize="characters" editable={!loading} />
          <InputField icon="mail-outline" label="University Email *" value={email} onChangeText={setEmail} placeholder="hassan@student.edu" keyboardType="email-address" editable={!loading} />
          <InputField icon="call-outline" label="Phone Number *" value={phone} onChangeText={setPhone} placeholder="03001234567" keyboardType="phone-pad" editable={!loading} />

          <Text style={styles.label}>Department / Institute *</Text>
          <View style={styles.pickerWrapper}>
            <Ionicons name="business-outline" size={18} color={COLORS.textMuted} style={styles.inputIcon} />
            <Picker
              selectedValue={institute}
              onValueChange={setInstitute}
              style={styles.picker}
              dropdownIconColor={COLORS.textSecondary}
              enabled={!loading}
            >
              <Picker.Item label="Choose your institute..." value="" color={COLORS.textMuted} />
              {INSTITUTES.map((inst) => (
                <Picker.Item key={inst} label={inst} value={inst} color="#111827" />
              ))}
            </Picker>
          </View>

          <View style={styles.row2}>
            <View style={{ flex: 1.3, marginRight: 8 }}>
              <InputField icon="school-outline" label="Program *" value={program} onChangeText={setProgram} placeholder="BS Software Eng." autoCapitalize="words" editable={!loading} />
            </View>
            <View style={{ flex: 0.9 }}>
              <InputField icon="calendar-outline" label="Semester *" value={semester} onChangeText={setSemester} placeholder="5th" autoCapitalize="words" editable={!loading} />
            </View>
          </View>

          <InputField icon="lock-closed-outline" label="Password (min 6 chars) *" value={password} onChangeText={setPassword} placeholder="Create password" secureTextEntry editable={!loading} />
          <InputField icon="checkmark-circle-outline" label="Confirm Password *" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter password" secureTextEntry editable={!loading} />

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.btnText}>Create Account</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.loginLink} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <Text style={styles.loginTextBold}>Sign In</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  headerArea: { alignItems: 'center', marginBottom: 22 },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  inputRowFocused: { borderColor: COLORS.primary, backgroundColor: 'rgba(99,102,241,0.06)' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.textPrimary, fontSize: 14 },
  pickerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingLeft: 14,
    marginBottom: 14,
    height: 50,
  },
  picker: { flex: 1, color: COLORS.textPrimary },
  row2: { flexDirection: 'row' },
  btn: {
    backgroundColor: COLORS.primary,
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 18,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  loginLink: { flexDirection: 'row', justifyContent: 'center' },
  loginText: { color: COLORS.textSecondary, fontSize: 14 },
  loginTextBold: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
});
