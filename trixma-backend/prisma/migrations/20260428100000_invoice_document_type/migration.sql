CREATE TYPE "document_type" AS ENUM ('invoice', 'estimate', 'credit_note');

ALTER TABLE "invoices" ADD COLUMN "document_type" "document_type" NOT NULL DEFAULT 'invoice';

CREATE INDEX "invoices_document_type_idx" ON "invoices"("document_type");
