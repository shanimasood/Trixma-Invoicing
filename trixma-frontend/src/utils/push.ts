import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { registerPushToken, unregisterPushToken } from '../api/push.api';

// Expo SDK 53+ removed Android push from Expo Go: importing `expo-notifications`
// at module-eval throws there, taking the whole app down. We load the module
// lazily AND only when we're outside Expo Go, so dev-in-Expo-Go and prod-builds
// share a single code path. In Expo Go, every push function below is a no-op.
const isExpoGo = Constants.appOwnership === 'expo';

type NotificationsModule = typeof import('expo-notifications');

let cached: NotificationsModule | null | undefined;

function loadNotifications(): NotificationsModule | null {
  if (isExpoGo) return null;
  if (cached !== undefined) return cached;
  try {
    // Dynamic require — Metro still bundles it, but evaluation only happens
    // here when we know push is supported.
    cached = require('expo-notifications') as NotificationsModule;
    // Foreground notification behavior — banner + sound when the app is open.
    cached.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    return cached;
  } catch {
    cached = null;
    return null;
  }
}

// True when push *can* work on this build of the app on this device.
export function isPushAvailable(): boolean {
  if (isExpoGo) return false;
  if (Platform.OS === 'web') return false;
  if (!Device.isDevice) return false;
  return loadNotifications() !== null;
}

// Returns the Expo push token string or null if push isn't available.
export async function getExpoPushToken(): Promise<string | null> {
  const N = loadNotifications();
  if (!N) return null;
  if (!Device.isDevice || Platform.OS === 'web') return null;

  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('default', {
      name: 'default',
      importance: N.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1976d2',
    });
  }

  const existing = await N.getPermissionsAsync();
  let granted = existing.granted;
  if (!granted && existing.canAskAgain) {
    const ask = await N.requestPermissionsAsync();
    granted = ask.granted;
  }
  if (!granted) return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any)?.easConfig?.projectId;

  try {
    const result = await N.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return result.data;
  } catch {
    return null;
  }
}

// Boot-time registration. Idempotent — safe to call on every app open.
export async function registerForPush(): Promise<void> {
  if (!isPushAvailable()) return;
  const token = await getExpoPushToken();
  if (!token) return;
  try {
    await registerPushToken({
      token,
      deviceName: Device.deviceName ?? undefined,
      platform:
        Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web'
          ? Platform.OS
          : undefined,
    });
  } catch {
    // Server may be unreachable on app boot; silent retry happens next launch.
  }
}

export async function unregisterCurrentDevice(): Promise<void> {
  if (!isPushAvailable()) return;
  const token = await getExpoPushToken();
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch { /* ignore */ }
}

// Wraps Notifications.addNotificationResponseReceivedListener so callers don't
// have to import expo-notifications themselves (and crash in Expo Go).
// Returns an unsubscribe function. In Expo Go this is a no-op.
export function subscribeToNotificationTaps(
  handler: (data: Record<string, unknown> | undefined) => void,
): () => void {
  const N = loadNotifications();
  if (!N) return () => {};
  const sub = N.addNotificationResponseReceivedListener((response) => {
    handler(response.notification.request.content.data);
  });
  return () => sub.remove();
}
