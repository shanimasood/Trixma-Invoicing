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
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { BillExpensesDto } from './dto/bill-expenses.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('expenses')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class ExpensesController {
  constructor(private expenses: ExpensesService) {}

  @Get()
  list(
    @CurrentUser() user: any,
    @Query('billed') billed?: string,
    @Query('billable') billable?: string,
    @Query('clientId') clientId?: string,
  ) {
    return this.expenses.list(user.id, { billed, billable, clientId });
  }

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateExpenseDto) {
    return this.expenses.create(user.id, dto);
  }

  @Post('bill')
  bill(@CurrentUser() user: any, @Body() dto: BillExpensesDto) {
    return this.expenses.billExpenses(user.id, dto.expenseIds);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.expenses.getOne(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expenses.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.expenses.remove(user.id, id);
  }
}
