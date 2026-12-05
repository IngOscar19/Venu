import { useCallback, useRef } from 'react';
import { normalizeTicketKey } from '../api/tickets';
import { SCAN_DEBOUNCE_MS } from '../constants/config';

/**
 * Evita procesar el mismo boleto repetidamente mientras el staff
 * mantiene el celular apuntando al QR (incluso si la firma dinámica rota).
 */
export function useDebouncedScan(debounceMs: number = SCAN_DEBOUNCE_MS) {
  const lastScanRef = useRef<{ key: string; timestamp: number } | null>(null);

  const shouldAccept = useCallback(
    (rawCode: string): boolean => {
      const trimmed = rawCode.trim();
      if (!trimmed) return false;

      const key = normalizeTicketKey(trimmed);
      const now = Date.now();
      const prev = lastScanRef.current;

      if (prev && prev.key === key && now - prev.timestamp < debounceMs) {
        return false;
      }

      lastScanRef.current = { key, timestamp: now };
      return true;
    },
    [debounceMs]
  );

  const reset = useCallback(() => {
    lastScanRef.current = null;
  }, []);

  return { shouldAccept, reset };
}
