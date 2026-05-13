import Constants from 'expo-constants';

const fromEnv = process.env.EXPO_PUBLIC_API_URL;
const fromExtra = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const API_URL =
  fromEnv ?? fromExtra ?? 'http://localhost:3000/api/v1';

export const TOKEN_STORAGE_KEY = 'trixma.auth.token';
export const REFRESH_TOKEN_STORAGE_KEY = 'trixma.auth.refresh';
export const USER_STORAGE_KEY = 'trixma.auth.user';
