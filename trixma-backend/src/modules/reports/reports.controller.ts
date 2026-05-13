import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ReportsService } from './reports.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('reports')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class ReportsController {
  constructor(private reports: ReportsService) {}

  @Get('revenue-by-month')
  revenueByMonth(
    @CurrentUser() user: any,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.revenueByMonth(user.id, { from, to });
  }

  @Get('revenue-by-client')
  revenueByClient(
    @CurrentUser() user: any,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.revenueByClient(user.id, { from, to });
  }

  @Get('aged-receivables')
  agedReceivables(@CurrentUser() user: any) {
    return this.reports.agedReceivables(user.id);
  }

  @Get('tax-by-month')
  taxByMonth(
    @CurrentUser() user: any,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.taxByMonth(user.id, { from, to });
  }
}
