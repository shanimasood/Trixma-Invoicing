import { create } from 'zustand';

export type SnackbarTone = 'info' | 'success' | 'error';

interface SnackbarState {
  visible: boolean;
  message: string;
  tone: SnackbarTone;
  // Auto-dismiss timeout in ms; 0 to disable.
  duration: number;
  show: (message: string, options?: { tone?: SnackbarTone; duration?: number }) => void;
  dismiss: () => void;
}

export const useSnackbarStore = create<SnackbarState>((set) => ({
  visible: false,
  message: '',
  tone: 'info',
  duration: 3500,

  show: (message, options) =>
    set({
      visible: true,
      message,
      tone: options?.tone ?? 'info',
      duration: options?.duration ?? 3500,
    }),

  dismiss: () => set({ visible: false }),
}));

// Imperative shortcuts so non-component callers (axios interceptors, async
// helpers) can pop a snackbar without going through hooks.
export const showSnackbar = (
  message: string,
  options?: { tone?: SnackbarTone; duration?: number },
) => useSnackbarStore.getState().show(message, options);

export const showSuccess = (message: string) => showSnackbar(message, { tone: 'success' });
export const showError = (message: string) => showSnackbar(message, { tone: 'error' });
