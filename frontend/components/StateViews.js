import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';

export function LoadingState({ message = 'Loading...', color = COLORS.primary }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={color} />
      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'folder-open-outline', title, subtitle, actionLabel, onAction }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={54} color="#374151" />
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.emptySub}>{subtitle}</Text>}
      {!!actionLabel && onAction && (
        <TouchableOpacity style={styles.retryBtn} onPress={onAction}>
          <Text style={styles.retryText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Ionicons name="alert-circle-outline" size={18} color="#f87171" />
      <Text style={styles.errorText}>{message}</Text>
      {onRetry && (
        <TouchableOpacity onPress={onRetry} style={styles.inlineRetry}>
          <Text style={styles.inlineRetryText}>Retry</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: { color: COLORS.textSecondary, fontSize: 13, marginTop: 12, fontWeight: '500' },
  emptyTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700', marginTop: 14, textAlign: 'center' },
  emptySub: { color: COLORS.textMuted, fontSize: 13, marginTop: 6, textAlign: 'center', lineHeight: 19 },
  retryBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(248,113,113,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.28)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: { color: '#fca5a5', fontSize: 12, fontWeight: '500', flex: 1 },
  inlineRetry: {
    backgroundColor: 'rgba(248,113,113,0.20)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  inlineRetryText: { color: '#fecaca', fontSize: 11, fontWeight: '700' },
});
