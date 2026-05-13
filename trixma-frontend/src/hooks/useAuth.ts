import { useMutation } from '@tanstack/react-query';
import * as AuthApi from '../api/auth.api';
import { useAuthStore } from '../store/auth.store';
import type { LoginInput, SignupInput } from '../schemas/auth.schema';

export function useAuth() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const setSession = useAuthStore((s) => s.setSession);

  // Sign-out: revoke server-side refresh token first (best-effort), then wipe
  // local. Even if the network call fails, local state always clears so the
  // user reaches /login.
  const signOut = async () => {
    const refreshToken = useAuthStore.getState().refreshToken;
    const clear = useAuthStore.getState().clear;
    if (refreshToken) {
      await AuthApi.logout(refreshToken);
    }
    await clear();
  };

  return {
    token,
    user,
    hydrated,
    isAuthenticated: !!token,
    setSession,
    signOut,
  };
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: (input: LoginInput) => AuthApi.login(input),
    onSuccess: ({ access_token, refresh_token, user }) =>
      setSession(access_token, refresh_token, user),
  });
}

export function useSignup() {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: (input: SignupInput) => AuthApi.signup(input),
    onSuccess: ({ access_token, refresh_token, user }) =>
      setSession(access_token, refresh_token, user),
  });
}
