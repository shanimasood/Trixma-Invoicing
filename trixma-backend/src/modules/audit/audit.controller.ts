import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuditService } from './audit.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('audit-log')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class AuditController {
  constructor(private audit: AuditService) {}

  @Get()
  list(
    @CurrentUser() user: any,
    @Query('entity') entity?: string,
    @Query('entityId') entityId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    const lim = limit ? parseInt(limit, 10) : undefined;
    return this.audit.list(user.id, {
      entity,
      entityId,
      from,
      to,
      limit: Number.isFinite(lim) ? lim : undefined,
    });
  }
}
