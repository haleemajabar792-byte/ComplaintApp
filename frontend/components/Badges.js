import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getPriorityMeta, getStatusMeta } from '../theme/theme';

export function StatusBadge({ status, compact = false }) {
  const meta = getStatusMeta(status);
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg, borderColor: meta.color + '44' }]}>
      {!compact && <Ionicons name={meta.icon} size={12} color={meta.color} style={{ marginRight: 4 }} />}
      <Text style={[styles.text, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

export function PriorityBadge({ priority }) {
  const meta = getPriorityMeta(priority);
  return (
    <View style={[styles.badge, { backgroundColor: meta.bg, borderColor: meta.color + '44' }]}>
      <View style={[styles.dot, { backgroundColor: meta.color }]} />
      <Text style={[styles.text, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
  },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 4 },
  text: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
});
