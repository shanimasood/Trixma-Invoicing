import { Stack } from 'expo-router';
import { useTheme } from 'react-native-paper';
import { themedStackOptions } from '../../../../src/utils/stackTheme';

export default function ClientsStack() {
  const theme = useTheme();
  return <Stack screenOptions={themedStackOptions(theme)} />;
}
