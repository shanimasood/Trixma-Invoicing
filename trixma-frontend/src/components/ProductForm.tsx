import { View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import {
  defaultProductForm,
  productFormSchema,
  type ProductFormInput,
} from '../schemas/product.schema';

interface ProductFormProps {
  defaults?: Partial<ProductFormInput>;
  submitLabel: string;
  loading?: boolean;
  onSubmit: (input: ProductFormInput) => void;
}

export function ProductForm({ defaults, submitLabel, loading, onSubmit }: ProductFormProps) {
  const merged: ProductFormInput = { ...defaultProductForm(), ...defaults };
  const { control, handleSubmit, formState: { isValid, isDirty } } = useForm<ProductFormInput>({
    resolver: zodResolver(productFormSchema),
    mode: 'onChange',
    defaultValues: merged,
  });

  // Inventory fields are only shown when trackStock is on.
  const trackStock = useWatch({ control, name: 'trackStock' });

  return (
    <>
      <Input control={control} name="name" label="Name *" />
      <Input control={control} name="description" label="Description" multiline numberOfLines={3} />
      <Input control={control} name="price" label="Price *" keyboardType="decimal-pad" />
      <Input control={control} name="unit" label="Unit (e.g. hour, item, kg)" />
      <Controller
        control={control}
        name="active"
        render={({ field }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="bodyMedium">Active</Text>
            <Switch value={field.value} onValueChange={field.onChange} />
          </View>
        )}
      />
      <Controller
        control={control}
        name="trackStock"
        render={({ field }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="bodyMedium">Track stock</Text>
            <Switch value={field.value} onValueChange={field.onChange} />
          </View>
        )}
      />
      {trackStock && (
        <>
          <Input
            control={control}
            name="stockOnHand"
            label="Stock on hand"
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <Input
            control={control}
            name="lowStockThreshold"
            label="Low-stock threshold (alert at or below)"
            keyboardType="decimal-pad"
            placeholder="0"
          />
        </>
      )}
      <Button
        label={submitLabel}
        onPress={handleSubmit(onSubmit)}
        loading={loading}
        disabled={!isValid || (defaults && !isDirty)}
      />
    </>
  );
}
