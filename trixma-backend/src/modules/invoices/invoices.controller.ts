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
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('invoices')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class InvoicesController {
  constructor(private invoices: InvoicesService) {}

  @Post()
  create(@CurrentUser() user: any, @Body() dto: CreateInvoiceDto) {
    return this.invoices.create(user.id, dto);
  }

  @Get()
  list(
    @CurrentUser() user: any,
    @Query('status') status?: string,
    @Query('clientId') clientId?: string,
    @Query('documentType') documentType?: string,
    @Query('search') search?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('minAmount') minAmount?: string,
    @Query('maxAmount') maxAmount?: string,
  ) {
    const min = minAmount !== undefined ? parseFloat(minAmount) : undefined;
    const max = maxAmount !== undefined ? parseFloat(maxAmount) : undefined;
    return this.invoices.list(user.id, {
      status,
      clientId,
      documentType,
      search,
      fromDate,
      toDate,
      minAmount: Number.isFinite(min) ? min : undefined,
      maxAmount: Number.isFinite(max) ? max : undefined,
    });
  }

  // Must be declared before `:id` so the literal segment matches first
  // (otherwise ParseUUIDPipe would reject "next-number").
  @Get('next-number')
  previewNextNumber(
    @CurrentUser() user: any,
    @Query('clientId', new ParseUUIDPipe()) clientId: string,
    @Query('documentType') documentType?: string,
  ) {
    return this.invoices.previewNextInvoiceNumber(
      user.id,
      clientId,
      (documentType ?? 'invoice') as any,
    );
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.getOne(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoices.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.remove(user.id, id);
  }

  @Post(':id/send')
  send(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.sendInvoice(user.id, id);
  }

  @Post(':id/share')
  async share(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    const token = await this.invoices.ensurePublicToken(user.id, id);
    return { token };
  }

  @Post(':id/duplicate')
  duplicate(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.duplicate(user.id, id);
  }

  @Post(':id/convert')
  convert(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.convertEstimateToInvoice(user.id, id);
  }

  @Get(':id/events')
  listEvents(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.invoices.listEvents(user.id, id);
  }

  @Get(':id/pdf')
  async getPdf(
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.invoices.getPdf(user.id, id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
