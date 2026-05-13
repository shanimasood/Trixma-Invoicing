import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Response } from 'express';
import { ExportsService } from './exports.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('exports')
@UseGuards(AuthGuard(['jwt', 'api-token']))
export class ExportsController {
  constructor(private exports: ExportsService) {}

  @Get('invoices.csv')
  async invoices(
    @CurrentUser() user: any,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.exports.invoicesCsv(user.id, { from, to });
    this.send(res, 'invoices', csv, from, to);
  }

  @Get('invoice-items.csv')
  async invoiceItems(
    @CurrentUser() user: any,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.exports.invoiceItemsCsv(user.id, { from, to });
    this.send(res, 'invoice-items', csv, from, to);
  }

  @Get('payments.csv')
  async payments(
    @CurrentUser() user: any,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.exports.paymentsCsv(user.id, { from, to });
    this.send(res, 'payments', csv, from, to);
  }

  @Get('expenses.csv')
  async expenses(
    @CurrentUser() user: any,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.exports.expensesCsv(user.id, { from, to });
    this.send(res, 'expenses', csv, from, to);
  }

  @Get('time-entries.csv')
  async timeEntries(
    @CurrentUser() user: any,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const csv = await this.exports.timeEntriesCsv(user.id, { from, to });
    this.send(res, 'time-entries', csv, from, to);
  }

  // Encode the date range into the filename so the user gets meaningful names
  // when multiple exports land in their Downloads folder.
  private send(res: Response, baseName: string, csv: string, from?: string, to?: string) {
    const datePart = from && to ? `_${from}_to_${to}` : from ? `_from_${from}` : to ? `_to_${to}` : '';
    const filename = `${baseName}${datePart}.csv`;
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': Buffer.byteLength(csv, 'utf8'),
    });
    res.end(csv);
  }
}
