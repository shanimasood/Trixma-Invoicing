import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Appearance, Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'trixma.theme.mode';

interface ThemeState {
  mode: ThemeMode;
  resolved: 'light' | 'dark';
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
}

function resolve(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
  }
  return mode;
}

const storage = {
  async get(): Promise<ThemeMode | null> {
    if (Platform.OS === 'web') return null;
    const v = await SecureStore.getItemAsync(STORAGE_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : null;
  },
  async set(value: ThemeMode): Promise<void> {
    if (Platform.OS === 'web') return;
    await SecureStore.setItemAsync(STORAGE_KEY, value);
  },
};

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',
  resolved: resolve('system'),
  hydrated: false,

  hydrate: async () => {
    const stored = await storage.get();
    const mode: ThemeMode = stored ?? 'system';
    set({ mode, resolved: resolve(mode), hydrated: true });
  },

  setMode: async (mode) => {
    await storage.set(mode);
    set({ mode, resolved: resolve(mode) });
  },
}));

// React to OS-level light/dark changes when the user's preference is "system".
Appearance.addChangeListener(({ colorScheme }) => {
  const { mode } = useThemeStore.getState();
  if (mode === 'system') {
    useThemeStore.setState({ resolved: colorScheme === 'dark' ? 'dark' : 'light' });
  }
});
