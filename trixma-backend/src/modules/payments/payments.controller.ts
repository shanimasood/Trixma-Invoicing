import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// Payments are nested under invoices: every payment belongs to exactly one
// invoice, and ownership flows through the invoice's user.
@Controller('invoices/:invoiceId/payments')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Get()
  list(
    @CurrentUser() user: any,
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
  ) {
    return this.payments.list(user.id, invoiceId);
  }

  @Post()
  record(
    @CurrentUser() user: any,
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.payments.record(user.id, invoiceId, dto);
  }

  @Delete(':paymentId')
  remove(
    @CurrentUser() user: any,
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
  ) {
    return this.payments.remove(user.id, invoiceId, paymentId);
  }
}
