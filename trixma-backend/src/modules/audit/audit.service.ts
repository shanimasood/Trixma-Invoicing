import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

interface RecordInput {
  userId: string;
  entity: string;
  entityId?: string;
  action: string;
  payload?: Prisma.InputJsonValue;
}

interface ListFilters {
  entity?: string;
  entityId?: string;
  from?: string;
  to?: string;
  limit?: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  // Fire-and-forget. Errors here must NEVER block the user-facing operation,
  // so we log and swallow.
  record(input: RecordInput): void {
    this.prisma.auditLog
      .create({
        data: {
          userId: input.userId,
          entity: input.entity,
          entityId: input.entityId,
          action: input.action,
          payload: input.payload ?? {},
        },
      })
      .catch((err) =>
        this.logger.warn(
          `Audit write failed (${input.entity}/${input.action}): ${(err as Error).message}`,
        ),
      );
  }

  async list(userId: string, filters: ListFilters) {
    const where: Prisma.AuditLogWhereInput = { userId };
    if (filters.entity) where.entity = filters.entity;
    if (filters.entityId) where.entityId = filters.entityId;
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) {
        where.createdAt.gte = new Date(filters.from);
      }
      if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) {
        const end = new Date(filters.to);
        end.setUTCHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
