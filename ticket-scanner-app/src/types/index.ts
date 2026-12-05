export type UserRole = 'ADMIN' | 'ORGANIZER' | 'ACCESS_OPERATOR' | 'CUSTOMER' | string;

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  organizerId?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Respuesta real de POST /api/auth/login del backend Venú */
export interface AuthResponseDto {
  token: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  organizerId?: string | null;
  organizerStatus?: string | null;
}

/** Respuesta real de POST /api/access/check-in del backend Venú */
export interface TicketValidationResultDto {
  success: boolean;
  message: string;
  ticketCode?: string | null;
  attendeeName?: string | null;
  sectionName?: string | null;
  eventName?: string | null;
  usedAt?: string | null;
}

export type ScanStatus =
  | 'valid'
  | 'used'
  | 'cancelled'
  | 'expired'
  | 'not_found'
  | 'unauthorized'
  | 'error';

export interface ValidationResult {
  status: ScanStatus;
  success: boolean;
  title: string;
  message: string;
  rawCode: string;
  ticketCode: string;
  attendeeName?: string | null;
  sectionName?: string | null;
  eventName?: string | null;
  usedAt?: string | null;
  scannedAt: string;
  sessionExpired?: boolean;
}

export interface ScanHistoryItem extends ValidationResult {
  id: string;
}

export type AuthStackParamList = {
  Login: undefined;
};

export type AppStackParamList = {
  Scanner: undefined;
  Result: { result: ValidationResult };
  History: undefined;
};
