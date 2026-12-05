import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/config';
import type { ScanHistoryItem } from '../types';
import { getStatusVisuals } from './ResultBanner';

interface TicketListItemProps {
  item: ScanHistoryItem;
  onPress?: () => void;
}

function formatTime(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--:--';
  }
}

export function TicketListItem({ item, onPress }: TicketListItemProps) {
  const visual = getStatusVisuals(item.status);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.75}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.iconBox, { backgroundColor: visual.bg, borderColor: visual.border }]}>
        <Ionicons name={visual.icon} size={22} color={visual.color} />
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.code} numberOfLines={1}>
            {item.ticketCode}
          </Text>
          <Text style={styles.time}>{formatTime(item.scannedAt)}</Text>
        </View>

        <Text style={[styles.statusTitle, { color: visual.color }]} numberOfLines={1}>
          {item.title}
        </Text>

        {(item.attendeeName || item.sectionName) && (
          <Text style={styles.meta} numberOfLines={1}>
            {[item.attendeeName, item.sectionName].filter(Boolean).join(' • ')}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  code: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  time: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  statusTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  meta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
});
