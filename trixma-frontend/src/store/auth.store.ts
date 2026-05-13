import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import {
  REFRESH_TOKEN_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../constants/config';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  currency: string;
  invoicePrefix: string;
  logoUrl: string | null;
  brandColor: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, refreshToken: string, user: AuthUser) => Promise<void>;
  setTokens: (token: string, refreshToken: string) => Promise<void>;
  setUser: (user: AuthUser) => Promise<void>;
  clear: () => Promise<void>;
}

// SecureStore is unavailable on web. Fall back to in-memory so dev on web at
// least loads — production targets are iOS/Android where SecureStore works.
const storage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    return SecureStore.getItemAsync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.deleteItemAsync(key);
  },
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  refreshToken: null,
  user: null,
  hydrated: false,

  hydrate: async () => {
    try {
      const [token, refreshToken, userJson] = await Promise.all([
        storage.getItem(TOKEN_STORAGE_KEY),
        storage.getItem(REFRESH_TOKEN_STORAGE_KEY),
        storage.getItem(USER_STORAGE_KEY),
      ]);
      const user = userJson ? (JSON.parse(userJson) as AuthUser) : null;
      set({ token, refreshToken, user, hydrated: true });
    } catch {
      set({ token: null, refreshToken: null, user: null, hydrated: true });
    }
  },

  setSession: async (token, refreshToken, user) => {
    await Promise.all([
      storage.setItem(TOKEN_STORAGE_KEY, token),
      storage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken),
      storage.setItem(USER_STORAGE_KEY, JSON.stringify(user)),
    ]);
    set({ token, refreshToken, user });
  },

  setTokens: async (token, refreshToken) => {
    await Promise.all([
      storage.setItem(TOKEN_STORAGE_KEY, token),
      storage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken),
    ]);
    set({ token, refreshToken });
  },

  setUser: async (user) => {
    await storage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    set({ user });
  },

  clear: async () => {
    await Promise.all([
      storage.removeItem(TOKEN_STORAGE_KEY),
      storage.removeItem(REFRESH_TOKEN_STORAGE_KEY),
      storage.removeItem(USER_STORAGE_KEY),
    ]);
    set({ token: null, refreshToken: null, user: null });
  },
}));

export const getAuthToken = () => useAuthStore.getState().token;
export const getRefreshToken = () => useAuthStore.getState().refreshToken;
export const clearAuthSession = () => useAuthStore.getState().clear();
