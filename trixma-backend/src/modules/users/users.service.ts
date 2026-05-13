import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const PUBLIC_FIELDS = {
  id: true,
  name: true,
  email: true,
  currency: true,
  invoicePrefix: true,
  logoUrl: true,
  brandColor: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_FIELDS,
    });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  create(data: { name: string; email: string; password: string }) {
    return this.prisma.user.create({
      data,
      select: PUBLIC_FIELDS,
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      currency?: string;
      invoicePrefix?: string;
      logoUrl?: string;
      brandColor?: string;
    },
  ) {
    // Normalize hex (allow with or without leading '#'; store with '#').
    const normalized = { ...data };
    if (normalized.brandColor && !normalized.brandColor.startsWith('#')) {
      normalized.brandColor = `#${normalized.brandColor}`;
    }
    return this.prisma.user.update({
      where: { id },
      data: normalized,
      select: PUBLIC_FIELDS,
    });
  }
}
