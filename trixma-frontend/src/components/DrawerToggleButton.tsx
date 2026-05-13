import { Pressable } from 'react-native';
import { useTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useDrawerStore } from '../store/drawer.store';

export function DrawerToggleButton() {
  const theme = useTheme();
  const setOpen = useDrawerStore((s) => s.setOpen);
  return (
    <Pressable
      hitSlop={12}
      onPress={() => setOpen(true)}
      style={{ paddingHorizontal: 16, paddingVertical: 8 }}
    >
      <MaterialCommunityIcons name="menu" size={24} color={theme.colors.onSurface} />
    </Pressable>
  );
}
