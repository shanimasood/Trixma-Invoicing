import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RemindersService } from './reminders.service';
import { CreateReminderDto } from './dto/create-reminder.dto';
import { UpdateReminderDto } from './dto/update-reminder.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('reminders')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class RemindersController {
  constructor(private reminders: RemindersService) {}

  @Get()
  list(@CurrentUser() user: any) {
    return this.reminders.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateReminderDto) {
    return this.reminders.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateReminderDto,
  ) {
    return this.reminders.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.reminders.remove(user.id, id);
  }
}
