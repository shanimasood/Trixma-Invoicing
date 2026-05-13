import { useQuery } from '@tanstack/react-query';
import { listAudit, type AuditFilters } from '../api/audit.api';

export function useAuditList(filters: AuditFilters = {}) {
  return useQuery({
    queryKey: ['audit-log', filters],
    queryFn: () => listAudit(filters),
  });
}
