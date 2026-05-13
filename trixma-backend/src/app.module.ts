import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ProductsModule } from './modules/products/products.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { RecurringModule } from './modules/recurring/recurring.module';
import { RemindersModule } from './modules/reminders/reminders.module';
import { ReportsModule } from './modules/reports/reports.module';
import { TimeEntriesModule } from './modules/time-entries/time-entries.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { MailModule } from './modules/mail/mail.module';
import { PublicModule } from './modules/public/public.module';
import { PortalModule } from './modules/portal/portal.module';
import { AuditModule } from './modules/audit/audit.module';
import { ApiTokensModule } from './modules/api-tokens/api-tokens.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { ExportsModule } from './modules/exports/exports.module';
import { PushModule } from './modules/push/push.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    MailModule,
    AuditModule,
    WebhooksModule,
    PushModule,
    AuthModule,
    ApiTokensModule,
    UsersModule,
    ClientsModule,
    ProductsModule,
    InvoicesModule,
    PaymentsModule,
    RecurringModule,
    RemindersModule,
    ReportsModule,
    TimeEntriesModule,
    ExpensesModule,
    DashboardModule,
    UploadsModule,
    PublicModule,
    PortalModule,
    ExportsModule,
  ],
})
export class AppModule {}
