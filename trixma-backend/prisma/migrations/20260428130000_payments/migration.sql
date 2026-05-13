-- New activity-log event types for payment lifecycle.
ALTER TYPE "invoice_event_type" ADD VALUE IF NOT EXISTS 'payment_recorded';
ALTER TYPE "invoice_event_type" ADD VALUE IF NOT EXISTS 'payment_deleted';

-- Denormalized "amount paid so far" on each invoice, maintained by the
-- payments service so list/dashboard queries don't need to sum payments.
ALTER TABLE "invoices" ADD COLUMN "amount_paid" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- Backfill: invoices that were already marked `paid` are treated as fully paid.
UPDATE "invoices" SET "amount_paid" = "total_amount" WHERE "status" = 'paid';

-- Payments table.
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paid_at" DATE NOT NULL,
    "method" VARCHAR(40),
    "notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "payments_invoice_id_idx" ON "payments"("invoice_id");

ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
