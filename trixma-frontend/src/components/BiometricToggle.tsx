import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import {
  authenticate,
  isBiometricEnabled,
  isBiometricSupported,
  setBiometricEnabled,
} from '../utils/biometric';

// Small self-contained row: "Lock with biometric  [switch]" + a hint line.
// Hides itself entirely if the device has no biometric hardware enrolled.
export function BiometricToggle() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([isBiometricSupported(), isBiometricEnabled()]).then(([sup, en]) => {
      if (cancelled) return;
      setSupported(sup);
      setEnabled(en);
    });
    return () => { cancelled = true; };
  }, []);

  if (supported === null) return null;
  if (!supported) {
    // Don't render the toggle on devices without biometric — would just confuse.
    return null;
  }

  const onToggle = async (next: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      if (next) {
        // Verify the user can authenticate before persisting the setting,
        // otherwise they'd be locked out at next app open.
        const ok = await authenticate('Confirm to enable biometric lock');
        if (!ok) {
          setBusy(false);
          Alert.alert('Not enabled', 'Biometric authentication failed or was cancelled.');
          return;
        }
      }
      await setBiometricEnabled(next);
      setEnabled(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text variant="bodyMedium">Lock with biometric</Text>
        <Switch value={enabled} disabled={busy} onValueChange={onToggle} />
      </View>
      <Text variant="bodySmall" style={styles.hint}>
        Require Face ID / fingerprint each time you open the app.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { opacity: 0.7 },
});
