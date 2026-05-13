import { Module } from '@nestjs/common';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { InvoicePdfService } from './invoice-pdf.service';
import { InvoiceOverdueCron } from './invoice-overdue.cron';

@Module({
  controllers: [InvoicesController],
  providers: [InvoicesService, InvoicePdfService, InvoiceOverdueCron],
  exports: [InvoicesService],
})
export class InvoicesModule {}
