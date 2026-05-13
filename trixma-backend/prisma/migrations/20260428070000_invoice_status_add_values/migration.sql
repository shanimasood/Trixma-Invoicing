-- Migration A: expand the InvoiceStatus enum.
--
-- Postgres forbids using a freshly-added enum value in the SAME transaction it
-- was added in, so this migration ONLY adds values. The default is changed
-- and the events table is created in the next migration.
--
-- Old enum had {paid, unpaid}. We want {draft, sent, viewed, paid, overdue, cancelled}.
-- We rename `unpaid` -> `sent` so existing rows keep a meaningful status.

ALTER TYPE "invoice_status" RENAME VALUE 'unpaid' TO 'sent';

ALTER TYPE "invoice_status" ADD VALUE IF NOT EXISTS 'draft';
ALTER TYPE "invoice_status" ADD VALUE IF NOT EXISTS 'viewed';
ALTER TYPE "invoice_status" ADD VALUE IF NOT EXISTS 'overdue';
ALTER TYPE "invoice_status" ADD VALUE IF NOT EXISTS 'cancelled';
