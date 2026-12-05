import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { validateTicket } from '../api/tickets';
import { ScanOverlay } from '../components/ScanOverlay';
import { COLORS } from '../constants/config';
import { useAuth } from '../context/AuthContext';
import { useDebouncedScan } from '../hooks/useDebouncedScan';
import { useHistoryStore } from '../store/historyStore';
import type { AppStackParamList } from '../types';

type ScannerNav = NativeStackNavigationProp<AppStackParamList, 'Scanner'>;

export function ScannerScreen() {
  useKeepAwake();

  const navigation = useNavigation<ScannerNav>();
  const isFocused = useIsFocused();
  const { user, logout } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();

  const [torchOn, setTorchOn] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const isProcessingRef = useRef(false);
  const isMountedRef = useRef(true);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const { shouldAccept } = useDebouncedScan();
  const items = useHistoryStore((state) => state.items);
  const addScan = useHistoryStore((state) => state.addScan);

  const validCount = items.filter((item) => item.success).length;

  const processCode = useCallback(
    async (rawCode: string) => {
      if (isProcessingRef.current || isValidating) return;
      if (!shouldAccept(rawCode)) return;

      isProcessingRef.current = true;
      setIsValidating(true);
      try {
        const result = await validateTicket(rawCode);
        if (!isMountedRef.current || result.sessionExpired) {
          return;
        }
        addScan(result);
        const routeNames = navigation.getState()?.routeNames;
        if (!routeNames || routeNames.includes('Result')) {
          navigation.navigate('Result', { result });
        }
      } finally {
        if (isMountedRef.current) {
          setIsValidating(false);
        }
        isProcessingRef.current = false;
      }
    },
    [addScan, isValidating, navigation, shouldAccept]
  );

  const handleBarCodeScanned = useCallback(
    (scan: BarcodeScanningResult) => {
      if (!isFocused || isValidating || manualModalVisible) return;
      if (scan.data) {
        void processCode(scan.data);
      }
    },
    [isFocused, isValidating, manualModalVisible, processCode]
  );

  const handleManualSubmit = () => {
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    setManualModalVisible(false);
    setManualCode('');
    void processCode(trimmed);
  };

  const handleConfirmLogout = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Deseas salir de tu cuenta de escaneo? El historial de esta sesión se limpiará.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: () => void logout() },
      ]
    );
  };

  // Permisos todavía cargando
  if (!permission) {
    return (
      <SafeAreaView style={styles.permissionScreen}>
        <Text style={styles.permissionText}>Verificando permiso de cámara...</Text>
      </SafeAreaView>
    );
  }

  // Permiso denegado
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionScreen}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIcon}>
            <Ionicons name="camera-outline" size={38} color={COLORS.primary} />
          </View>
          <Text style={styles.permissionTitle}>Se requiere acceso a la cámara</Text>
          <Text style={styles.permissionText}>
            Necesitamos permiso para abrir la cámara y escanear los códigos QR de los boletos.
          </Text>

          <TouchableOpacity
            style={styles.permissionButton}
            onPress={() => void requestPermission()}
            activeOpacity={0.85}
          >
            <Text style={styles.permissionButtonText}>Conceder permiso</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryLink}
            onPress={() => setManualModalVisible(true)}
          >
            <Text style={styles.secondaryLinkText}>Ingresar código manualmente</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      {isFocused && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchOn}
          barcodeScannerSettings={{
            barcodeTypes: ['qr', 'code128', 'ean13', 'pdf417'],
          }}
          onBarcodeScanned={handleBarCodeScanned}
        />
      )}

      <ScanOverlay isValidating={isValidating} />

      {/* Top HUD */}
      <SafeAreaView edges={['top']} style={styles.topHud}>
        <View style={styles.topBar}>
          <View style={styles.staffInfo}>
            <View style={styles.titleRow}>
              <Text style={styles.appTitle}>Venú Scanner</Text>
            </View>
            <Text style={styles.staffName} numberOfLines={1}>
              {user ? `${user.firstName} ${user.lastName}` : 'Staff'}
            </Text>
          </View>

          <View style={styles.topActions}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => navigation.navigate('History')}
              accessibilityLabel="Historial de escaneos"
            >
              <Ionicons name="list-outline" size={20} color={COLORS.textPrimary} />
              {items.length > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {items.length > 99 ? '99+' : items.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleConfirmLogout}
              accessibilityLabel="Cerrar sesión"
            >
              <Ionicons name="log-out-outline" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Session mini stats */}
        <View style={styles.statsStrip}>
          <View style={styles.statChip}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.valid} />
            <Text style={styles.statText}>
              <Text style={styles.statValue}>{validCount}</Text> válidos
            </Text>
          </View>
          <View style={styles.statChip}>
            <Ionicons name="scan-outline" size={14} color={COLORS.textSecondary} />
            <Text style={styles.statText}>
              <Text style={styles.statValue}>{items.length}</Text> escaneados
            </Text>
          </View>
        </View>
      </SafeAreaView>

      {/* Bottom Controls */}
      <SafeAreaView edges={['bottom']} style={styles.bottomHud}>
        <View style={styles.bottomControls}>
          <TouchableOpacity
            style={[styles.controlButton, torchOn && styles.controlButtonActive]}
            onPress={() => setTorchOn((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Ionicons
              name={torchOn ? 'flash' : 'flash-outline'}
              size={20}
              color={torchOn ? COLORS.white : COLORS.textPrimary}
            />
            <Text style={[styles.controlText, torchOn && styles.controlTextActive]}>
              {torchOn ? 'Linterna ON' : 'Linterna'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={() => setManualModalVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="keypad-outline" size={20} color={COLORS.textPrimary} />
            <Text style={styles.controlText}>Código manual</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Manual Code Modal */}
      <Modal
        visible={manualModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setManualModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Validación manual</Text>
            <Text style={styles.modalSubtitle}>
              Ingresa el código del boleto si el QR no se puede leer con la cámara.
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Ej. TCK-00123"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              value={manualCode}
              onChangeText={setManualCode}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleManualSubmit}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setManualModalVisible(false);
                  setManualCode('');
                }}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, !manualCode.trim() && { opacity: 0.5 }]}
                onPress={handleManualSubmit}
                disabled={!manualCode.trim()}
              >
                <Text style={styles.modalConfirmText}>Validar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.black,
  },
  permissionScreen: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  permissionCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  permissionIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  permissionTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  permissionText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  permissionButton: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  permissionButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryLink: {
    paddingVertical: 8,
  },
  secondaryLinkText: {
    color: COLORS.primary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  topHud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  staffInfo: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '800',
  },
  demoPill: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoPillText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  staffName: {
    color: 'rgba(240, 246, 252, 0.8)',
    fontSize: 12.5,
    marginTop: 2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(22, 27, 34, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statsStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(22, 27, 34, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  statValue: {
    color: COLORS.white,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bottomHud: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  bottomControls: {
    flexDirection: 'row',
    gap: 12,
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(22, 27, 34, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  controlButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  controlText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  controlTextActive: {
    color: COLORS.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  modalInput: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  demoTip: {
    color: COLORS.warning,
    fontSize: 11.5,
    lineHeight: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  modalConfirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
});
