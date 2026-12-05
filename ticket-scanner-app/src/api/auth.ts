import axios from 'axios';
import { apiClient } from './client';
import type { AuthResponseDto, LoginRequest, User } from '../types';

export interface LoginResult {
  token: string;
  user: User;
}

const ALLOWED_ROLES = new Set(['ADMIN', 'ORGANIZER', 'ACCESS_OPERATOR']);

export async function login(credentials: LoginRequest): Promise<LoginResult> {
  try {
    const { data } = await apiClient.post<AuthResponseDto>('/api/auth/login', {
      email: credentials.email.trim(),
      password: credentials.password,
    });

    const normalizedRole = String(data.role ?? '').toUpperCase();
    if (!ALLOWED_ROLES.has(normalizedRole)) {
      throw new Error(
        'Esta cuenta no tiene permisos de acceso para escanear boletos. Usa una cuenta de Organizador o Administrador.'
      );
    }

    const user: User = {
      id: data.userId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      role: normalizedRole,
      organizerId: data.organizerId ?? null,
    };

    return {
      token: data.token,
      user,
    };
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      const serverMsg =
        (err.response?.data as { message?: string; error?: string; title?: string } | undefined)
          ?.message ||
        (err.response?.data as { error?: string } | undefined)?.error;

      if (status === 401 || status === 400) {
        throw new Error(serverMsg || 'Correo o contraseña incorrectos.');
      }
      if (!err.response) {
        throw new Error('No se pudo conectar con el servidor. Verifica tu conexión a internet.');
      }
      throw new Error(serverMsg || `Error del servidor (${status}).`);
    }
    throw err instanceof Error ? err : new Error('No se pudo iniciar sesión.');
  }
}
