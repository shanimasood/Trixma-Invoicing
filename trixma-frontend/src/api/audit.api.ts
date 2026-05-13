import { api } from './client';

export interface AuditEntry {
  id: string;
  userId: string;
  entity: string;
  entityId: string | null;
  action: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AuditFilters {
  entity?: string;
  entityId?: string;
  from?: string;
  to?: string;
  limit?: number;
}

export async function listAudit(filters: AuditFilters = {}): Promise<AuditEntry[]> {
  const params: Record<string, string> = {};
  if (filters.entity) params.entity = filters.entity;
  if (filters.entityId) params.entityId = filters.entityId;
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.limit !== undefined) params.limit = String(filters.limit);
  const { data } = await api.get<AuditEntry[]>('/audit-log', { params });
  return data;
}
