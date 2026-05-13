import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useTheme } from 'react-native-paper';

import { CustomDrawer } from '../../src/components/CustomDrawer';

export default function AppLayout() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
      <CustomDrawer />
    </View>
  );
}
