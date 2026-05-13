import { View, StyleSheet } from 'react-native';
import { HelperText, TextInput, type TextInputProps } from 'react-native-paper';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form';

interface InputProps<TForm extends FieldValues>
  extends Omit<TextInputProps, 'value' | 'onChangeText' | 'onBlur' | 'error'> {
  name: FieldPath<TForm>;
  control: Control<TForm>;
  label: string;
}

export function Input<TForm extends FieldValues>({
  name,
  control,
  label,
  ...textInputProps
}: InputProps<TForm>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <View style={styles.wrapper}>
          <TextInput
            mode="outlined"
            label={label}
            value={(value as string | undefined) ?? ''}
            onChangeText={onChange}
            onBlur={onBlur}
            error={!!error}
            {...textInputProps}
          />
          <HelperText type="error" visible={!!error}>
            {error?.message ?? ' '}
          </HelperText>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 4 },
});
