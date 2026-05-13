import { api } from './client';
import type { AuthUser } from '../store/auth.store';
import type { LoginInput, SignupInput } from '../schemas/auth.schema';

// Backend returns snake_case `access_token` (NestJS @nestjs/jwt convention).
export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
}

export async function signup(input: SignupInput): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/signup', input);
  return data;
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', input);
  return data;
}

export async function logout(refreshToken: string): Promise<void> {
  await api.post('/auth/logout', { refresh_token: refreshToken }).catch(() => undefined);
}

export async function me(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>('/auth/me');
  return data;
}
