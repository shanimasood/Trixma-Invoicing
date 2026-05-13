import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SETTING_KEY = 'trixma.biometric.enabled';

// Web doesn't have a SecureStore implementation in expo, so the toggle is
// effectively no-op there. Same approach as the auth store's web fallback.
const storage = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.setItemAsync(key, value);
  },
  async del(key: string): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.deleteItemAsync(key);
  },
};

export async function isBiometricSupported(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const [hasHardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hasHardware && enrolled;
}

export async function isBiometricEnabled(): Promise<boolean> {
  const v = await storage.get(SETTING_KEY);
  return v === '1';
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (enabled) {
    await storage.set(SETTING_KEY, '1');
  } else {
    await storage.del(SETTING_KEY);
  }
}

// Returns true on success, false on user cancel / no biometric / failure.
export async function authenticate(reason: string): Promise<boolean> {
  if (Platform.OS === 'web') return true; // no-op on web
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    // disableDeviceFallback would force biometric only — leaving it false
    // lets the user fall back to PIN/passcode if biometric fails repeatedly.
    disableDeviceFallback: false,
    cancelLabel: 'Cancel',
  });
  return result.success;
}
