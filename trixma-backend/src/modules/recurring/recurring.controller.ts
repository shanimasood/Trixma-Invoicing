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
import { RecurringService } from './recurring.service';
import { CreateRecurringDto } from './dto/create-recurring.dto';
import { UpdateRecurringDto } from './dto/update-recurring.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('recurring')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class RecurringController {
  constructor(private recurring: RecurringService) {}

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateRecurringDto) {
    return this.recurring.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: any) {
    return this.recurring.list(user.id);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.recurring.getOne(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateRecurringDto,
  ) {
    return this.recurring.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.recurring.remove(user.id, id);
  }
}
