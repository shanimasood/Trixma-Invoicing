import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

const COOKIE = 'trixma_portal';

interface PortalJwtPayload {
  sub: string;
  type: 'portal';
}

declare module 'express-serve-static-core' {
  interface Request {
    // Set by PortalGuard once the cookie is verified.
    portalClient?: {
      id: string;
      name: string;
      email: string | null;
      userId: string;
    };
  }
}

@Injectable()
export class PortalGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request>();
    const res = ctx.switchToHttp().getResponse<Response>();
    const token = req.cookies?.[COOKIE];
    if (!token) {
      this.redirectToLogin(req, res);
      return false;
    }

    let payload: PortalJwtPayload;
    try {
      payload = await this.jwt.verifyAsync<PortalJwtPayload>(token);
    } catch {
      this.redirectToLogin(req, res);
      return false;
    }
    if (payload.type !== 'portal') {
      // A regular user JWT must not be usable as a portal session.
      this.redirectToLogin(req, res);
      return false;
    }

    const client = await this.prisma.client.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        userId: true,
        portalEnabled: true,
      },
    });
    if (!client || !client.portalEnabled) {
      this.redirectToLogin(req, res);
      return false;
    }

    req.portalClient = {
      id: client.id,
      name: client.name,
      email: client.email,
      userId: client.userId,
    };
    return true;
  }

  private redirectToLogin(_req: Request, res: Response) {
    res.redirect(302, '/portal/login');
  }
}
