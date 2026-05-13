import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const STORAGE_KEY = 'trixma.onboarding.completed';

interface OnboardingState {
  completed: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  markComplete: () => Promise<void>;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  completed: false,
  hydrated: false,

  hydrate: async () => {
    if (Platform.OS === 'web') {
      set({ completed: true, hydrated: true });
      return;
    }
    const v = await SecureStore.getItemAsync(STORAGE_KEY);
    set({ completed: v === '1', hydrated: true });
  },

  markComplete: async () => {
    if (Platform.OS !== 'web') {
      await SecureStore.setItemAsync(STORAGE_KEY, '1');
    }
    set({ completed: true });
  },
}));
