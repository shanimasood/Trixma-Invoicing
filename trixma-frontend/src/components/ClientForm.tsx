import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { AvatarPicker } from './AvatarPicker';
import { clientFormSchema, type ClientFormInput } from '../schemas/client.schema';

interface ClientFormProps {
  defaults?: Partial<ClientFormInput>;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (input: ClientFormInput) => void;
}

export function ClientForm({ defaults, submitLabel, loading, onSubmit }: ClientFormProps) {
  const { control, handleSubmit, formState: { isValid, isDirty } } = useForm<ClientFormInput>({
    resolver: zodResolver(clientFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: defaults?.name ?? '',
      code: defaults?.code ?? '',
      email: defaults?.email ?? '',
      phone: defaults?.phone ?? '',
      address: defaults?.address ?? '',
      avatarUrl: defaults?.avatarUrl ?? '',
    },
  });

  return (
    <>
      <Controller
        control={control}
        name="avatarUrl"
        render={({ field }) => (
          <AvatarPicker value={field.value} onChange={field.onChange} />
        )}
      />
      <Input control={control} name="name" label="Name *" autoComplete="name" />
      <Input
        control={control}
        name="code"
        label="Code (used in invoice numbers, e.g. ACME)"
        autoCapitalize="characters"
        maxLength={20}
      />
      <Input
        control={control}
        name="email"
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Input
        control={control}
        name="phone"
        label="Phone"
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <Input control={control} name="address" label="Address" multiline numberOfLines={3} />
      <Button
        label={submitLabel}
        onPress={handleSubmit(onSubmit)}
        loading={loading}
        disabled={!isValid || (defaults && !isDirty)}
      />
    </>
  );
}
