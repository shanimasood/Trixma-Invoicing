import { Module } from '@nestjs/common';
import { InvoicePdfService } from '../invoices/invoice-pdf.service';
import { PublicController } from './public.controller';

@Module({
  controllers: [PublicController],
  providers: [InvoicePdfService],
})
export class PublicModule {}
