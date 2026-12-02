import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';

function FeatureRow({ icon, title, description }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIconContainer}>
        <Ionicons name={icon} size={22} color={COLORS.primary} />
      </View>
      <View style={styles.featureTextContainer}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDescription}>{description}</Text>
      </View>
    </View>
  );
}

export default function WelcomeScreen({ navigation }) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={styles.glow1} />
      <View style={styles.glow2} />

      <View style={styles.inner}>
        <View style={styles.logoSection}>
          <View style={styles.iconCircle}>
            <Ionicons name="chatbubbles" size={44} color={COLORS.primary} />
          </View>
          <Text style={styles.appName}>InstiSolve</Text>
          <Text style={styles.tagline}>University Complaint & Resolution Portal</Text>
        </View>

        <View style={styles.featuresSection}>
          <FeatureRow
            icon="shield-checkmark-outline"
            title="Verified Role Security"
            description="Dedicated portals for students, administrators, and department heads."
          />
          <FeatureRow
            icon="git-branch-outline"
            title="Smart Department Routing"
            description="Complaints route to Academics, Exam, Hostel, IT, Transport, or Accounts."
          />
          <FeatureRow
            icon="time-outline"
            title="Live Timeline & Alerts"
            description="Track every status change, response, attachment, and resolution rating."
          />
        </View>

        <View style={styles.actionSection}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.82}
          >
            <Text style={styles.primaryBtnText}>Student Sign In</Text>
            <Ionicons name="arrow-forward" size={18} color="#fff" style={{ marginLeft: 8 }} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.82}
          >
            <Text style={styles.secondaryBtnText}>Create Student Account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.adminLink}
            onPress={() => navigation.navigate('AdminLogin')}
            activeOpacity={0.8}
          >
            <Ionicons name="shield-outline" size={14} color={COLORS.adminAccent} />
            <Text style={styles.adminLinkText}>Admin / Department Head Portal</Text>
          </TouchableOpacity>

          <Text style={styles.footerText}>Version 2.0 • Secure Student Portal</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  glow1: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(99,102,241,0.12)',
    top: -60,
    right: -60,
  },
  glow2: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(59,130,246,0.08)',
    bottom: -80,
    left: -80,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 18,
  },
  logoSection: { alignItems: 'center', marginTop: 18 },
  iconCircle: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  appName: { fontSize: 30, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: 0.5 },
  tagline: { fontSize: 13, color: COLORS.textSecondary, marginTop: 6, fontWeight: '500' },
  featuresSection: { marginVertical: 12 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
  },
  featureIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  featureTextContainer: { flex: 1 },
  featureTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 3 },
  featureDescription: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  actionSection: { alignItems: 'center', paddingBottom: 6 },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    width: '100%',
    paddingVertical: 15,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(99,102,241,0.45)',
    marginBottom: 14,
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '600' },
  adminLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  adminLinkText: { color: COLORS.adminAccent, fontSize: 13, fontWeight: '600' },
  footerText: { fontSize: 11, color: '#4b5563', fontWeight: '500' },
});
