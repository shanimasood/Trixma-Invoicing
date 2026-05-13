import { api } from './client';

export interface Client {
  id: string;
  userId: string;
  name: string;
  code: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  avatarUrl: string | null;
  nextInvoiceSeq: number;
  portalEnabled: boolean;
  portalLastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientInput {
  name: string;
  code?: string;
  email?: string;
  phone?: string;
  address?: string;
  avatarUrl?: string;
}

export type UpdateClientInput = Partial<CreateClientInput>;

export async function listClients(): Promise<Client[]> {
  const { data } = await api.get<Client[]>('/clients');
  return data;
}

export async function getClient(id: string): Promise<Client> {
  const { data } = await api.get<Client>(`/clients/${id}`);
  return data;
}

export async function createClient(input: CreateClientInput): Promise<Client> {
  const { data } = await api.post<Client>('/clients', input);
  return data;
}

export async function updateClient(id: string, input: UpdateClientInput): Promise<Client> {
  const { data } = await api.patch<Client>(`/clients/${id}`, input);
  return data;
}

export async function deleteClient(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/clients/${id}`);
  return data;
}

export interface PortalInviteResult {
  ok: true;
  setupUrl: string;
}

export async function invitePortal(id: string): Promise<PortalInviteResult> {
  const { data } = await api.post<PortalInviteResult>(`/clients/${id}/portal-invite`);
  return data;
}

export async function disablePortal(id: string): Promise<{ ok: true }> {
  const { data } = await api.post<{ ok: true }>(`/clients/${id}/portal-disable`);
  return data;
}
