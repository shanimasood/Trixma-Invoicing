import { api } from './client';

export interface RegisterPushTokenInput {
  token: string;
  deviceName?: string;
  platform?: 'ios' | 'android' | 'web';
}

export async function registerPushToken(input: RegisterPushTokenInput): Promise<void> {
  await api.post('/push-tokens', input);
}

export async function unregisterPushToken(token: string): Promise<void> {
  await api.delete(`/push-tokens/${encodeURIComponent(token)}`);
}
