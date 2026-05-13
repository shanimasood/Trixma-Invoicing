import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ClientsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async create(userId: string, dto: CreateClientDto) {
    const client = await this.prisma.client.create({
      data: { ...dto, userId },
    });
    this.audit.record({
      userId,
      entity: 'client',
      entityId: client.id,
      action: 'created',
      payload: { name: client.name },
    });
    return client;
  }

  list(userId: string) {
    return this.prisma.client.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOne(userId: string, id: string) {
    const client = await this.prisma.client.findFirst({
      where: { id, userId },
    });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async update(userId: string, id: string, dto: UpdateClientDto) {
    await this.getOne(userId, id);
    const updated = await this.prisma.client.update({
      where: { id },
      data: dto,
    });
    this.audit.record({
      userId,
      entity: 'client',
      entityId: id,
      action: 'updated',
      payload: { changedFields: Object.keys(dto) },
    });
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.getOne(userId, id);
    try {
      await this.prisma.client.delete({ where: { id } });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(
          'Cannot delete: this client has invoices. Delete or reassign them first.',
        );
      }
      throw e;
    }
    this.audit.record({
      userId,
      entity: 'client',
      entityId: id,
      action: 'deleted',
      payload: { name: existing.name },
    });
    return { id };
  }
}
