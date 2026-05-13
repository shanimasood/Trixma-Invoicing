import { StyleSheet } from 'react-native';
import { Button as PaperButton, type ButtonProps as PaperButtonProps } from 'react-native-paper';

interface ButtonProps extends Omit<PaperButtonProps, 'children'> {
  label: string;
}

export function Button({
  label,
  mode = 'contained',
  loading,
  disabled,
  contentStyle,
  style,
  ...rest
}: ButtonProps) {
  return (
    <PaperButton
      mode={mode}
      loading={loading}
      disabled={disabled || loading}
      contentStyle={[styles.content, contentStyle]}
      style={[styles.button, style]}
      {...rest}
    >
      {label}
    </PaperButton>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 12 },
  content: { paddingVertical: 4 },
});
