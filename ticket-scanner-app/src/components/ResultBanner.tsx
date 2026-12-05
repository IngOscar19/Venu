import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/config';
import type { ScanStatus } from '../types';

interface ResultBannerProps {
  status: ScanStatus;
  title: string;
  message: string;
}

export function getStatusVisuals(status: ScanStatus) {
  switch (status) {
    case 'valid':
      return {
        color: COLORS.valid,
        bg: COLORS.validBg,
        border: COLORS.validBorder,
        icon: 'checkmark-circle' as const,
        label: 'VÁLIDO',
      };
    case 'used':
      return {
        color: COLORS.error,
        bg: COLORS.errorBg,
        border: COLORS.errorBorder,
        icon: 'close-circle' as const,
        label: 'YA USADO',
      };
    case 'cancelled':
      return {
        color: COLORS.error,
        bg: COLORS.errorBg,
        border: COLORS.errorBorder,
        icon: 'ban' as const,
        label: 'CANCELADO',
      };
    case 'expired':
      return {
        color: COLORS.warning,
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        icon: 'time' as const,
        label: 'EXPIRADO',
      };
    case 'not_found':
    case 'unauthorized':
      return {
        color: COLORS.warning,
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        icon: 'warning' as const,
        label: status === 'unauthorized' ? 'SIN PERMISO' : 'NO ENCONTRADO',
      };
    default:
      return {
        color: COLORS.error,
        bg: COLORS.errorBg,
        border: COLORS.errorBorder,
        icon: 'alert-circle' as const,
        label: 'ERROR',
      };
  }
}

export function ResultBanner({ status, title, message }: ResultBannerProps) {
  const visual = getStatusVisuals(status);

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: visual.bg, borderColor: visual.border },
      ]}
    >
      <View style={[styles.iconCircle, { backgroundColor: visual.color }]}>
        <Ionicons name={visual.icon} size={46} color={COLORS.white} />
      </View>

      <Text style={[styles.badgeText, { color: visual.color }]}>{visual.label}</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 24,
    borderWidth: 1.5,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
