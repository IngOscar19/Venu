import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { User } from '../types';

const KEYS = {
  TOKEN: 'venu_scanner_auth_token',
  USER: 'venu_scanner_user',
  USED_TICKETS: 'venu_scanner_used_tickets',
} as const;

export interface StoredUsedTicket {
  usedAt: string;
  attendeeName?: string | null;
  sectionName?: string | null;
  eventName?: string | null;
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const secureStorage = {
  async saveSession(token: string, user: User): Promise<void> {
    await Promise.all([
      setItem(KEYS.TOKEN, token),
      setItem(KEYS.USER, JSON.stringify(user)),
    ]);
  },

  async getToken(): Promise<string | null> {
    return getItem(KEYS.TOKEN);
  },

  async getUser(): Promise<User | null> {
    const raw = await getItem(KEYS.USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteItem(KEYS.TOKEN),
      deleteItem(KEYS.USER),
    ]);
  },

  async getUsedTickets(): Promise<Record<string, StoredUsedTicket>> {
    const raw = await getItem(KEYS.USED_TICKETS);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredUsedTicket>) : {};
    } catch {
      return {};
    }
  },

  async saveUsedTickets(map: Record<string, StoredUsedTicket>): Promise<void> {
    await setItem(KEYS.USED_TICKETS, JSON.stringify(map));
  },
};
