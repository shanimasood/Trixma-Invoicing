import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { Link } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Screen } from '../../src/components/ui/Screen';
import { Input } from '../../src/components/ui/Input';
import { Button } from '../../src/components/ui/Button';
import { Logo } from '../../src/components/Logo';
import { signupSchema, type SignupInput } from '../../src/schemas/auth.schema';
import { useSignup } from '../../src/hooks/useAuth';
import { extractErrorMessage } from '../../src/api/client';
import { showError } from '../../src/store/snackbar.store';

export default function SignupScreen() {
  const { control, handleSubmit, formState: { isValid } } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    mode: 'onChange',
    defaultValues: { name: '', email: '', password: '' },
  });

  const signup = useSignup();

  const onSubmit = handleSubmit((values) => {
    signup.mutate(values, {
      onError: (err) => showError(extractErrorMessage(err, 'Signup failed')),
    });
  });

  return (
    <Screen scroll>
      <View style={styles.brand}>
        <Logo variant="vertical" height={120} />
      </View>
      <View style={styles.header}>
        <Text variant="headlineMedium" style={styles.title}>Create your account</Text>
        <Text variant="bodyMedium" style={styles.subtitle}>Start invoicing with Trixma</Text>
      </View>

      <Input control={control} name="name" label="Name" autoComplete="name" textContentType="name" />
      <Input
        control={control}
        name="email"
        label="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Input
        control={control}
        name="password"
        label="Password"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password-new"
        textContentType="newPassword"
      />

      <Button
        label="Sign up"
        onPress={onSubmit}
        loading={signup.isPending}
        disabled={!isValid}
      />

      <View style={styles.footer}>
        <Text variant="bodyMedium">Already have an account? </Text>
        <Link href="/login" replace>
          <Text variant="bodyMedium" style={styles.link}>Log in</Text>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', marginTop: 24, marginBottom: 24 },
  header: { gap: 6, marginBottom: 16, alignItems: 'center' },
  title: { fontWeight: '700', textAlign: 'center' },
  subtitle: { opacity: 0.7, textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 12 },
  link: { fontWeight: '600', textDecorationLine: 'underline' },
});
