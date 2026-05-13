import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { DashboardService } from './dashboard.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('dashboard')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class DashboardController {
  constructor(private dashboard: DashboardService) {}

  @Get()
  overview(@CurrentUser() user: any) {
    return this.dashboard.getOverview(user.id);
  }
}
