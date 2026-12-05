import axios from 'axios';
import { apiClient } from './client';
import { secureStorage, type StoredUsedTicket } from '../storage/secureStorage';
import type {
  ScanStatus,
  TicketValidationResultDto,
  ValidationResult,
} from '../types';

const DYNAMIC_QR_WINDOW_SECONDS = 20;

/** Caché en memoria respaldada por almacenamiento persistente del dispositivo */
let usedTicketsCache: Record<string, StoredUsedTicket> | null = null;
let loadPromise: Promise<Record<string, StoredUsedTicket>> | null = null;

async function ensureUsedTicketsLoaded(): Promise<Record<string, StoredUsedTicket>> {
  if (usedTicketsCache) return usedTicketsCache;
  if (!loadPromise) {
    loadPromise = secureStorage
      .getUsedTickets()
      .then((stored) => {
        usedTicketsCache = stored;
        return stored;
      })
      .finally(() => {
        loadPromise = null;
      });
  }
  return loadPromise;
}

async function markTicketAsUsed(
  canonicalKey: string,
  entry: StoredUsedTicket
): Promise<void> {
  const store = await ensureUsedTicketsLoaded();
  store[canonicalKey] = entry;
  // Limitar tamaño máximo conservando los más recientes si supera 1000 boletos
  const keys = Object.keys(store);
  if (keys.length > 1000) {
    const oldestKey = keys[0];
    if (oldestKey) {
      delete store[oldestKey];
    }
  }
  await secureStorage.saveUsedTickets(store);
}

/**
 * Extrae el código único del boleto sin importar si viene como QR dinámico
 * (DYN:{TicketCode}:{Ventana}:{Firma8}) o código directo.
 */
export function extractDisplayCode(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (trimmed.toUpperCase().startsWith('DYN:')) {
    const parts = trimmed.split(':');
    if (parts.length >= 4) {
      // Soporta códigos que pudieran contener ':' internos antes de ventana y firma
      return parts.slice(1, -2).join(':').trim() || parts[1].trim();
    }
    if (parts.length >= 2 && parts[1]) {
      return parts[1].trim();
    }
  }
  return trimmed;
}

export function normalizeTicketKey(rawCode: string): string {
  return extractDisplayCode(rawCode).trim().toUpperCase();
}

function extractDynamicWindow(rawCode: string): number | null {
  const trimmed = rawCode.trim();
  if (!trimmed.toUpperCase().startsWith('DYN:')) return null;
  const parts = trimmed.split(':');
  if (parts.length < 4) return null;
  const windowStr = parts[parts.length - 2];
  const parsed = Number.parseInt(windowStr, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function classifyBackendFailure(
  dto: TicketValidationResultDto,
  httpStatus?: number
): { status: ScanStatus; title: string } {
  const msg = (dto.message || '').toLowerCase();

  if (dto.usedAt || msg.includes('ya utilizado') || msg.includes('ya fue usado')) {
    return { status: 'used', title: 'Boleto ya utilizado' };
  }
  if (msg.includes('reembols')) {
    return { status: 'cancelled', title: 'Boleto reembolsado' };
  }
  if (msg.includes('cancelado')) {
    return { status: 'cancelled', title: 'Boleto cancelado' };
  }
  if (msg.includes('expirado') || msg.includes('firma dinámica')) {
    return { status: 'expired', title: 'Código QR expirado o inválido' };
  }
  if (
    httpStatus === 404 ||
    msg.includes('no encontrado') ||
    msg.includes('código inválido')
  ) {
    return { status: 'not_found', title: 'Boleto no encontrado' };
  }
  if (httpStatus === 401 || httpStatus === 403 || msg.includes('no tienes permiso')) {
    return { status: 'unauthorized', title: 'Sin permiso para este evento' };
  }
  if (msg.includes('no corresponde al evento')) {
    return { status: 'not_found', title: 'Boleto de otro evento' };
  }

  return { status: 'error', title: 'Acceso denegado' };
}

/**
 * Valida y registra el check-in de un boleto contra POST /api/access/check-in.
 * Soporta tanto códigos estáticos como QR dinámicos (DYN:{TicketCode}:{Ventana}:{Firma8}).
 */
export async function validateTicket(
  rawCode: string,
  options?: { eventId?: string | null }
): Promise<ValidationResult> {
  const cleaned = rawCode.trim();
  const displayCode = extractDisplayCode(cleaned);
  const canonicalKey = normalizeTicketKey(cleaned);
  const nowIso = new Date().toISOString();

  try {
    const { data } = await apiClient.post<TicketValidationResultDto>('/api/access/check-in', {
      ticketCode: cleaned,
      eventId: options?.eventId ?? null,
    });

    if (data.success) {
      const effectiveUsedAt = data.usedAt || nowIso;
      await markTicketAsUsed(canonicalKey, {
        usedAt: effectiveUsedAt,
        attendeeName: data.attendeeName,
        sectionName: data.sectionName,
        eventName: data.eventName,
      });

      return {
        status: 'valid',
        success: true,
        title: 'Acceso autorizado',
        message: data.message || 'Acceso AUTORIZADO. ¡Bienvenido!',
        rawCode: cleaned,
        ticketCode: data.ticketCode || displayCode,
        attendeeName: data.attendeeName,
        sectionName: data.sectionName,
        eventName: data.eventName,
        usedAt: effectiveUsedAt,
        scannedAt: nowIso,
      };
    }

    const classified = classifyBackendFailure(data);
    return {
      status: classified.status,
      success: false,
      title: classified.title,
      message: data.message || 'No se pudo validar el boleto.',
      rawCode: cleaned,
      ticketCode: data.ticketCode || displayCode,
      attendeeName: data.attendeeName,
      sectionName: data.sectionName,
      eventName: data.eventName,
      usedAt: data.usedAt,
      scannedAt: nowIso,
    };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const httpStatus = err.response?.status;
      const body = err.response?.data as TicketValidationResultDto | undefined;

      // AccessController devuelve 400 BadRequest con el TicketValidationResultDto completo
      if (body && typeof body.message === 'string') {
        const classified = classifyBackendFailure(body, httpStatus);
        return {
          status: classified.status,
          success: false,
          title: classified.title,
          message: body.message,
          rawCode: cleaned,
          ticketCode: body.ticketCode || displayCode,
          attendeeName: body.attendeeName,
          sectionName: body.sectionName,
          eventName: body.eventName,
          usedAt: body.usedAt,
          scannedAt: nowIso,
        };
      }

      if (httpStatus === 401 || httpStatus === 403) {
        return {
          status: 'unauthorized',
          success: false,
          title: 'Sin autorización',
          message:
            httpStatus === 401
              ? 'Tu sesión expiró. Inicia sesión nuevamente.'
              : 'Tu cuenta no tiene permiso para hacer check-in.',
          rawCode: cleaned,
          ticketCode: displayCode,
          scannedAt: nowIso,
          sessionExpired: httpStatus === 401,
        };
      }

      if (!err.response) {
        return {
          status: 'error',
          success: false,
          title: 'Sin conexión',
          message: 'No se pudo contactar al servidor. Verifica tu conexión a internet.',
          rawCode: cleaned,
          ticketCode: displayCode,
          scannedAt: nowIso,
        };
      }
    }

    return {
      status: 'error',
      success: false,
      title: 'Error de validación',
      message: 'Ocurrió un error inesperado al validar el boleto.',
      rawCode: cleaned,
      ticketCode: displayCode,
      scannedAt: nowIso,
    };
  }
}
