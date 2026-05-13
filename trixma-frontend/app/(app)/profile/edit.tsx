import { useState } from 'react';
import { View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import { Stack, useRouter } from 'expo-router';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Screen } from '../../../src/components/ui/Screen';
import { Input } from '../../../src/components/ui/Input';
import { Button } from '../../../src/components/ui/Button';
import { AvatarPicker } from '../../../src/components/AvatarPicker';
import { useAuth } from '../../../src/hooks/useAuth';
import { useUpdateMe } from '../../../src/hooks/useUpdateMe';
import {
  isLocalFileUri,
  profileFormSchema,
  toProfileApiInput,
  type ProfileFormInput,
} from '../../../src/schemas/me.schema';
import { extractErrorMessage } from '../../../src/api/client';
import { showError } from '../../../src/store/snackbar.store';
import { uploadImage } from '../../../src/api/uploads.api';

export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const update = useUpdateMe();
  const [uploading, setUploading] = useState(false);

  const { control, handleSubmit, formState: { isValid, isDirty } } = useForm<ProfileFormInput>({
    resolver: zodResolver(profileFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: user?.name ?? '',
      currency: user?.currency ?? 'USD',
      invoicePrefix: user?.invoicePrefix ?? 'INV',
      brandColor: user?.brandColor ?? '',
      logoUrl: user?.logoUrl ?? '',
    },
  });

  const onSubmit = async (form: ProfileFormInput) => {
    let payload = toProfileApiInput(form);

    if (isLocalFileUri(form.logoUrl)) {
      setUploading(true);
      try {
        const url = await uploadImage(form.logoUrl);
        payload = { ...payload, logoUrl: url };
      } catch (err) {
        setUploading(false);
        showError(extractErrorMessage(err, 'Logo upload failed'));
        return;
      }
      setUploading(false);
    }

    update.mutate(payload, {
      onSuccess: () => router.back(),
      onError: (err) => showError(extractErrorMessage(err, 'Could not save')),
    });
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit profile' }} />
      <Screen scroll>
        <Controller
          control={control}
          name="logoUrl"
          render={({ field }) => (
            <AvatarPicker
              value={field.value}
              onChange={field.onChange}
              label="LOGO"
              size={108}
            />
          )}
        />

        <Input control={control} name="name" label="Display name" autoComplete="name" />

        <Input
          control={control}
          name="currency"
          label="Currency (3-letter ISO code)"
          autoCapitalize="characters"
          maxLength={3}
        />
        <Text variant="bodySmall" style={{ opacity: 0.6 }}>
          Examples: USD, EUR, GBP, INR, PKR — affects every money amount in the app.
        </Text>

        <Input
          control={control}
          name="invoicePrefix"
          label="Invoice prefix"
          autoCapitalize="characters"
          maxLength={10}
        />
        <Text variant="bodySmall" style={{ opacity: 0.6 }}>
          Used for auto-generated numbers, e.g.{' '}
          <Text style={{ fontWeight: '600' }}>{`${user?.invoicePrefix ?? 'INV'}-ACME-0001`}</Text>
        </Text>

        <Input
          control={control}
          name="brandColor"
          label="Brand color (hex, e.g. #1976d2)"
          autoCapitalize="none"
          maxLength={7}
          placeholder="#1976d2"
        />
        <BrandColorPreview control={control} />

        <Button
          label="Save changes"
          loading={uploading || update.isPending}
          disabled={!isValid || (!isDirty && !uploading)}
          onPress={handleSubmit(onSubmit)}
        />
      </Screen>
    </>
  );
}

// Tiny live swatch so the user can see the hex they typed before saving.
function BrandColorPreview({ control }: { control: Control<ProfileFormInput> }) {
  const theme = useTheme();
  const value = useWatch({ control, name: 'brandColor' }) ?? '';
  const valid = /^#?[0-9A-Fa-f]{6}$/.test(value);
  const color = valid ? (value.startsWith('#') ? value : `#${value}`) : theme.colors.surfaceVariant;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -8 }}>
      <View style={{ width: 18, height: 18, borderRadius: 4, backgroundColor: color, borderWidth: 1, borderColor: theme.colors.outline }} />
      <Text variant="bodySmall" style={{ opacity: 0.7 }}>
        {valid ? color : 'Enter a hex color to preview'}
      </Text>
    </View>
  );
}
