import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { TimeEntriesService } from './time-entries.service';
import { CreateTimeEntryDto } from './dto/create-time-entry.dto';
import { UpdateTimeEntryDto } from './dto/update-time-entry.dto';
import { BillEntriesDto } from './dto/bill-entries.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('time-entries')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class TimeEntriesController {
  constructor(private timeEntries: TimeEntriesService) {}

  @Get()
  list(
    @CurrentUser() user: any,
    @Query('billed') billed?: string,
    @Query('clientId') clientId?: string,
  ) {
    return this.timeEntries.list(user.id, { billed, clientId });
  }

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateTimeEntryDto) {
    return this.timeEntries.create(user.id, dto);
  }

  @Post('bill')
  bill(@CurrentUser() user: any, @Body() dto: BillEntriesDto) {
    return this.timeEntries.billEntries(user.id, dto.entryIds);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.timeEntries.getOne(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTimeEntryDto,
  ) {
    return this.timeEntries.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.timeEntries.remove(user.id, id);
  }
}
