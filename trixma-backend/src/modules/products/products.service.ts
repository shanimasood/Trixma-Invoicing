import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async create(userId: string, dto: CreateProductDto) {
    const product = await this.prisma.product.create({
      data: { ...dto, userId },
    });
    this.audit.record({
      userId,
      entity: 'product',
      entityId: product.id,
      action: 'created',
      payload: { name: product.name },
    });
    return product;
  }

  list(userId: string, includeInactive = false) {
    return this.prisma.product.findMany({
      where: {
        userId,
        ...(includeInactive ? {} : { active: true }),
      },
      orderBy: { name: 'asc' },
    });
  }

  // Tracked items at or below their threshold. We can't compare two columns
  // through Prisma's typed query builder, so we use a small raw SQL fragment.
  async listLowStock(userId: string) {
    return this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        unit: string | null;
        stock_on_hand: string;
        low_stock_threshold: string;
      }>
    >`
      SELECT id, name, unit, stock_on_hand::text, low_stock_threshold::text
      FROM products
      WHERE user_id = ${userId}::uuid
        AND track_stock = true
        AND stock_on_hand <= low_stock_threshold
      ORDER BY name ASC
    `.then((rows) =>
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        unit: r.unit,
        stockOnHand: r.stock_on_hand,
        lowStockThreshold: r.low_stock_threshold,
      })),
    );
  }

  async getOne(userId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, userId },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(userId: string, id: string, dto: UpdateProductDto) {
    await this.getOne(userId, id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: dto,
    });
    this.audit.record({
      userId,
      entity: 'product',
      entityId: id,
      action: 'updated',
      payload: { changedFields: Object.keys(dto) },
    });
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.getOne(userId, id);
    await this.prisma.product.delete({ where: { id } });
    this.audit.record({
      userId,
      entity: 'product',
      entityId: id,
      action: 'deleted',
      payload: { name: existing.name },
    });
    return { id };
  }

  // Atomic adjustment: pass `delta` (can be negative) to bump stockOnHand.
  // Returns the updated product so the UI can react immediately.
  async adjustStock(userId: string, id: string, delta: number) {
    await this.getOne(userId, id);
    const updated = await this.prisma.product.update({
      where: { id },
      data: { stockOnHand: { increment: new Prisma.Decimal(delta) } },
    });
    this.audit.record({
      userId,
      entity: 'product',
      entityId: id,
      action: 'stock_adjusted',
      payload: { delta, newStock: updated.stockOnHand.toString() },
    });
    return updated;
  }
}
