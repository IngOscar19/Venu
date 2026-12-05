import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/config';

interface ScanOverlayProps {
  isValidating: boolean;
}

const FRAME_SIZE = 256;
const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;

export function ScanOverlay({ isValidating }: ScanOverlayProps) {
  return (
    <View style={styles.container} pointerEvents="none">
      <View style={styles.maskRow} />

      <View style={styles.middleRow}>
        <View style={styles.maskSide} />

        <View style={styles.frame}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />

          {isValidating && (
            <View style={styles.loadingPill}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.loadingText}>Validando boleto...</Text>
            </View>
          )}
        </View>

        <View style={styles.maskSide} />
      </View>

      <View style={[styles.maskRow, styles.bottomMask]}>
        <Text style={styles.hintText}>
          {isValidating
            ? 'Consultando servidor...'
            : 'Coloca el código QR dentro del recuadro'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
  },
  maskRow: {
    flex: 1,
    backgroundColor: 'rgba(13, 17, 23, 0.65)',
  },
  bottomMask: {
    alignItems: 'center',
    paddingTop: 24,
  },
  middleRow: {
    flexDirection: 'row',
    height: FRAME_SIZE,
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(13, 17, 23, 0.65)',
  },
  frame: {
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: COLORS.primary,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: 12,
  },
  loadingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(13, 17, 23, 0.88)',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  loadingText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  hintText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
});
