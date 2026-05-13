import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button as PaperButton, PaperProvider, Text, useTheme } from 'react-native-paper';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useAuthStore } from '../src/store/auth.store';
import { useThemeStore } from '../src/store/theme.store';
import { useOnboardingStore } from '../src/store/onboarding.store';
import { authenticate, isBiometricEnabled } from '../src/utils/biometric';
import { registerForPush, subscribeToNotificationTaps } from '../src/utils/push';
import { Logo } from '../src/components/Logo';
import { AppSnackbar } from '../src/components/AppSnackbar';
import { trixmaDarkTheme, trixmaLightTheme } from '../src/theme/brand';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

function AuthGate() {
  const segments = useSegments();
  const router = useRouter();
  const theme = useTheme();
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);
  const themeHydrated = useThemeStore((s) => s.hydrated);
  const onboardingCompleted = useOnboardingStore((s) => s.completed);
  const onboardingHydrated = useOnboardingStore((s) => s.hydrated);

  // Biometric gate state:
  //   null     = haven't checked yet
  //   'open'   = biometric off OR already unlocked this session — pass through
  //   'locked' = biometric on, awaiting/failed prompt — show lock screen
  const [bioState, setBioState] = useState<null | 'open' | 'locked'>(null);

  // Re-evaluate the biometric gate when authentication state changes.
  // Logging out resets the lock so the next user has to authenticate again.
  useEffect(() => {
    if (!hydrated) return;
    if (!token) {
      // Unauthed users go straight to the login flow; biometric is irrelevant.
      setBioState('open');
      return;
    }
    let cancelled = false;
    isBiometricEnabled().then((enabled) => {
      if (cancelled) return;
      setBioState(enabled ? 'locked' : 'open');
    });
    return () => { cancelled = true; };
  }, [hydrated, token]);

  // Auto-trigger the prompt when we transition into 'locked'.
  useEffect(() => {
    if (bioState !== 'locked') return;
    authenticate('Unlock Trixma').then((ok) => {
      if (ok) setBioState('open');
      // If the user cancels, the lock screen stays up with a Retry button.
    });
  }, [bioState]);

  useEffect(() => {
    if (!hydrated) return;
    if (!onboardingHydrated) return;
    if (bioState !== 'open') return; // don't navigate while still gating

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboarding = (segments as readonly string[]).includes('onboarding');

    if (!token && !inAuthGroup) {
      router.replace('/login');
    } else if (token && inAuthGroup) {
      router.replace(onboardingCompleted ? '/dashboard' : '/onboarding');
    } else if (token && !onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    }
  }, [hydrated, token, segments, router, bioState, onboardingHydrated, onboardingCompleted]);

  // Register the device for push once auth + biometric gates are clear.
  // Idempotent on the server — repeated calls just bump lastUsedAt.
  useEffect(() => {
    if (!token || bioState !== 'open') return;
    registerForPush();
  }, [token, bioState]);

  // Tapping a notification routes the user to the linked invoice.
  // subscribeToNotificationTaps is a no-op in Expo Go (where expo-notifications
  // throws at module-eval), so this is safe everywhere.
  useEffect(() => {
    return subscribeToNotificationTaps((data) => {
      const invoiceId = (data as { invoiceId?: string } | undefined)?.invoiceId;
      if (invoiceId) {
        router.push(`/invoices/${invoiceId}`);
      }
    });
  }, [router]);

  if (!hydrated || !themeHydrated || bioState === null) {
    return (
      <View style={[styles.splash, { backgroundColor: theme.colors.background }]}>
        <Logo variant="vertical" height={120} />
        <ActivityIndicator size="large" style={{ marginTop: 32 }} />
      </View>
    );
  }

  if (bioState === 'locked') {
    return (
      <View style={[styles.splash, { backgroundColor: theme.colors.background }]}>
        <Logo variant="vertical" height={140} />
        <Text variant="bodyMedium" style={styles.locked}>Locked</Text>
        <PaperButton
          mode="contained"
          icon="fingerprint"
          onPress={async () => {
            const ok = await authenticate('Unlock Trixma');
            if (ok) setBioState('open');
          }}
        >
          Unlock
        </PaperButton>
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydrateOnboarding = useOnboardingStore((s) => s.hydrate);
  const resolved = useThemeStore((s) => s.resolved);

  useEffect(() => {
    hydrate();
    hydrateTheme();
    hydrateOnboarding();
  }, [hydrate, hydrateTheme, hydrateOnboarding]);

  const paperTheme = resolved === 'dark' ? trixmaDarkTheme : trixmaLightTheme;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={paperTheme}>
          <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
          <AuthGate />
          <AppSnackbar />
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  locked: { opacity: 0.7, marginVertical: 12, letterSpacing: 0.5 },
});
