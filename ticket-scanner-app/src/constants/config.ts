export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') ||
  'https://venu-api-eybrg6drhxdmhnf6.northcentralus-01.azurewebsites.net';

export const API_TIMEOUT_MS = 15000;

/** Tiempo mínimo (ms) antes de volver a procesar el mismo código QR */
export const SCAN_DEBOUNCE_MS = 3000;

export const COLORS = {
  // Venú Dark Identity
  bg: '#0D1117',
  surface: '#161B22',
  elevated: '#21262D',
  border: '#30363D',
  borderSubtle: '#21262D',

  // Brand
  primary: '#FA4616',
  primaryPressed: '#D93B10',
  primarySoft: 'rgba(250, 70, 22, 0.16)',

  // Text
  textPrimary: '#F0F6FC',
  textSecondary: '#8B949E',
  textMuted: '#6E7681',

  // Semantic Result States
  valid: '#10B981',
  validBg: 'rgba(16, 185, 129, 0.15)',
  validBorder: 'rgba(16, 185, 129, 0.45)',

  error: '#EF4444',
  errorBg: 'rgba(239, 68, 68, 0.15)',
  errorBorder: 'rgba(239, 68, 68, 0.45)',

  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.15)',
  warningBorder: 'rgba(245, 158, 11, 0.45)',

  white: '#FFFFFF',
  black: '#000000',
} as const;
