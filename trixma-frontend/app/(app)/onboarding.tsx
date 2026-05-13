import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, SegmentedButtons, Text, useTheme, type MD3Theme } from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Screen } from '../../src/components/ui/Screen';
import { Button } from '../../src/components/ui/Button';
import { Logo } from '../../src/components/Logo';
import { BrandGradient } from '../../src/components/BrandGradient';
import { useAuth } from '../../src/hooks/useAuth';
import { useUpdateMe } from '../../src/hooks/useUpdateMe';
import { useOnboardingStore } from '../../src/store/onboarding.store';
import { showError, showSuccess } from '../../src/store/snackbar.store';
import { extractErrorMessage } from '../../src/api/client';

const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'PKR', 'AED'];
const COMMON_COLORS = ['#1976d2', '#0a7c46', '#b85e00', '#7d2cc1', '#c0392b', '#0f172a'];

export default function OnboardingScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const update = useUpdateMe();
  const markComplete = useOnboardingStore((s) => s.markComplete);

  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState(user?.currency ?? 'USD');
  const [prefix, setPrefix] = useState(user?.invoicePrefix ?? 'INV');
  const [brandColor, setBrandColor] = useState(user?.brandColor ?? '#1976d2');

  const onFinish = () => {
    update.mutate(
      { currency, invoicePrefix: prefix, brandColor },
      {
        onSuccess: async () => {
          await markComplete();
          showSuccess("You're all set — welcome to Trixma!");
          router.replace('/dashboard');
        },
        onError: (err) => showError(extractErrorMessage(err, 'Could not save')),
      },
    );
  };

  const skip = async () => {
    await markComplete();
    router.replace('/dashboard');
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen>
        <View style={styles.brand}>
          <Logo variant="vertical" height={88} />
        </View>

        <View style={styles.progress}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i <= step ? theme.colors.primary : theme.colors.surfaceVariant,
                  width: i === step ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>

        {step === 0 && (
          <Step
            icon="cash-multiple"
            title="Choose your currency"
            body="Every money amount in the app uses this. You can always change it later in your profile."
            theme={theme}
          >
            <View style={styles.tilesRow}>
              {COMMON_CURRENCIES.map((c) => (
                <PickerTile
                  key={c}
                  label={c}
                  active={currency === c}
                  onPress={() => setCurrency(c)}
                  theme={theme}
                />
              ))}
            </View>
          </Step>
        )}

        {step === 1 && (
          <Step
            icon="file-document-edit-outline"
            title="Invoice number prefix"
            body="A short tag that goes in front of every auto-generated invoice number — for example INV-ACME-0001."
            theme={theme}
          >
            <SegmentedButtons
              value={prefix}
              onValueChange={setPrefix}
              buttons={[
                { value: 'INV', label: 'INV' },
                { value: 'BILL', label: 'BILL' },
                { value: 'TRX', label: 'TRX' },
              ]}
            />
            <Text variant="bodySmall" style={[styles.preview, { color: theme.colors.onSurfaceVariant }]}>
              Preview: <Text style={{ fontWeight: '700' }}>{prefix}-ACME-0001</Text>
            </Text>
          </Step>
        )}

        {step === 2 && (
          <Step
            icon="palette-outline"
            title="Pick your brand color"
            body="Used on invoice PDFs and your client portal. Pick one now or change anytime in your profile."
            theme={theme}
          >
            <View style={styles.tilesRow}>
              {COMMON_COLORS.map((c) => (
                <ColorTile
                  key={c}
                  color={c}
                  active={brandColor.toLowerCase() === c.toLowerCase()}
                  onPress={() => setBrandColor(c)}
                  theme={theme}
                />
              ))}
            </View>
          </Step>
        )}

        <View style={{ flex: 1 }} />

        <View style={styles.footer}>
          {step > 0 ? (
            <Button
              label="Back"
              mode="text"
              onPress={() => setStep((s) => Math.max(0, s - 1))}
              style={{ flex: 1 }}
            />
          ) : (
            <Button label="Skip" mode="text" onPress={skip} style={{ flex: 1 }} />
          )}

          {step < 2 ? (
            <Button
              label="Continue"
              icon="arrow-right"
              onPress={() => setStep((s) => Math.min(2, s + 1))}
              style={{ flex: 2 }}
            />
          ) : (
            <Button
              label="Finish"
              icon="check"
              loading={update.isPending}
              onPress={onFinish}
              style={{ flex: 2 }}
            />
          )}
        </View>
      </Screen>
    </>
  );
}

function Step({
  icon,
  title,
  body,
  theme,
  children,
}: {
  icon: string;
  title: string;
  body: string;
  theme: MD3Theme;
  children: React.ReactNode;
}) {
  return (
    <BrandGradient variant="soft" radius={20} style={styles.stepCard}>
      <View style={styles.stepContent}>
        <View style={[styles.iconBubble, { backgroundColor: theme.colors.primaryContainer }]}>
          <MaterialCommunityIcons
            name={icon as never}
            size={28}
            color={theme.colors.onPrimaryContainer}
          />
        </View>
        <Text variant="headlineSmall" style={styles.title}>{title}</Text>
        <Text variant="bodyMedium" style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>
          {body}
        </Text>
        <View style={{ marginTop: 12 }}>{children}</View>
      </View>
    </BrandGradient>
  );
}

function PickerTile({
  label,
  active,
  onPress,
  theme,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  theme: MD3Theme;
}) {
  return (
    <View style={[
      styles.tile,
      {
        backgroundColor: active ? theme.colors.primaryContainer : theme.colors.background,
        borderColor: active ? theme.colors.primary : theme.colors.outlineVariant,
      },
    ]}>
      <Text
        variant="titleMedium"
        onPress={onPress}
        style={{
          color: active ? theme.colors.primary : theme.colors.onSurface,
          fontWeight: '700',
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function ColorTile({
  color,
  active,
  onPress,
  theme,
}: {
  color: string;
  active: boolean;
  onPress: () => void;
  theme: MD3Theme;
}) {
  return (
    <View
      style={[
        styles.colorTile,
        {
          backgroundColor: color,
          borderColor: active ? theme.colors.onSurface : 'transparent',
        },
      ]}
      onTouchEnd={onPress}
    >
      {active ? (
        <MaterialCommunityIcons name="check" size={22} color="#fff" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', marginTop: 8, marginBottom: 16 },
  progress: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 12 },
  dot: { height: 8, borderRadius: 4 },
  stepCard: { marginBottom: 0 },
  stepContent: { paddingVertical: 20, paddingHorizontal: 20, gap: 8, alignItems: 'center' },
  iconBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontWeight: '800', textAlign: 'center' },
  body: { textAlign: 'center', maxWidth: 320 },
  preview: { marginTop: 12 },
  tilesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  tile: {
    minWidth: 88,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  colorTile: {
    width: 56,
    height: 56,
    borderRadius: 12,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
