import React, { useEffect } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ResultBanner } from '../components/ResultBanner';
import { COLORS } from '../constants/config';
import type { AppStackParamList } from '../types';

type ResultRoute = RouteProp<AppStackParamList, 'Result'>;
type ResultNav = NativeStackNavigationProp<AppStackParamList, 'Result'>;

function formatDateTime(iso?: string | null): string | null {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

export function ResultScreen() {
  const route = useRoute<ResultRoute>();
  const navigation = useNavigation<ResultNav>();
  const { result } = route.params;

  useEffect(() => {
    if (Platform.OS === 'web') return;

    if (result.status === 'valid') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (
      result.status === 'expired' ||
      result.status === 'not_found' ||
      result.status === 'unauthorized'
    ) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Vibration.vibrate([0, 90, 60, 90]);
    } else {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Vibration.vibrate([0, 180, 80, 180]);
    }
  }, [result.status]);

  const usedAtFormatted = formatDateTime(result.usedAt);
  const scannedAtFormatted = formatDateTime(result.scannedAt);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <ResultBanner
          status={result.status}
          title={result.title}
          message={result.message}
        />

        {/* Detalles del boleto */}
        <View style={styles.detailsCard}>
          <Text style={styles.sectionHeader}>DETALLE DEL BOLETO</Text>

          <DetailRow label="Código" value={result.ticketCode} tabular />
          {result.eventName && <DetailRow label="Evento" value={result.eventName} />}
          {result.attendeeName && (
            <DetailRow label="Asistente" value={result.attendeeName} />
          )}
          {result.sectionName && (
            <DetailRow label="Sección" value={result.sectionName} highlight />
          )}
          {usedAtFormatted && (
            <DetailRow
              label={result.status === 'used' ? 'Usado previamente' : 'Hora de acceso'}
              value={usedAtFormatted}
              tabular
            />
          )}
          {scannedAtFormatted && (
            <DetailRow label="Escaneado" value={scannedAtFormatted} tabular isLast />
          )}
        </View>
      </ScrollView>

      {/* CTA principal fijo abajo */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.scanNextButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.85}
        >
          <Ionicons name="qr-code-outline" size={22} color={COLORS.white} />
          <Text style={styles.scanNextText}>Escanear siguiente</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function DetailRow({
  label,
  value,
  highlight = false,
  tabular = false,
  isLast = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  tabular?: boolean;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.detailRow, !isLast && styles.detailRowBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text
        style={[
          styles.detailValue,
          highlight && styles.detailValueHighlight,
          tabular && styles.tabular,
        ]}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 20,
    gap: 18,
  },
  detailsCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 18,
  },
  sectionHeader: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 11,
  },
  detailRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  detailLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  detailValue: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  detailValueHighlight: {
    color: COLORS.primary,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bg,
  },
  scanNextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    height: 56,
    borderRadius: 16,
  },
  scanNextText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
  },
});
