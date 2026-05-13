import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateMe, type UpdateMeInput } from '../api/me.api';
import { useAuthStore } from '../store/auth.store';

export function useUpdateMe() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (input: UpdateMeInput) => updateMe(input),
    onSuccess: async (user) => {
      await setUser(user);
      // Currency change affects every money formatter on the dashboard.
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
