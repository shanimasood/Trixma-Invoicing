import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createClient,
  deleteClient,
  disablePortal,
  getClient,
  invitePortal,
  listClients,
  updateClient,
  type CreateClientInput,
  type UpdateClientInput,
} from '../api/clients.api';

const KEYS = {
  list: ['clients'] as const,
  detail: (id: string) => ['clients', id] as const,
};

export function useClientsList() {
  return useQuery({
    queryKey: KEYS.list,
    queryFn: listClients,
  });
}

export function useClient(id: string | undefined) {
  return useQuery({
    queryKey: id ? KEYS.detail(id) : ['clients', 'noop'],
    queryFn: () => getClient(id as string),
    enabled: !!id,
  });
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: KEYS.list });
  // Dashboard surfaces client names in recent invoices.
  qc.invalidateQueries({ queryKey: ['dashboard'] });
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateClientInput) => createClient(input),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateClientInput }) => updateClient(id, input),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      invalidateAll(qc);
    },
  });
}

export function useDeleteClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteClient(id),
    onSuccess: () => invalidateAll(qc),
  });
}

export function useInvitePortal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invitePortal(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: KEYS.list });
    },
  });
}

export function useDisablePortal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => disablePortal(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: KEYS.detail(id) });
      qc.invalidateQueries({ queryKey: KEYS.list });
    },
  });
}
