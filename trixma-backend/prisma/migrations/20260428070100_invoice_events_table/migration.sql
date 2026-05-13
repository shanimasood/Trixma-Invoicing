-- Migration B: now that the new enum values are committed, change the default
-- and create the activity-log table.

ALTER TABLE "invoices" ALTER COLUMN "status" SET DEFAULT 'draft';

CREATE TYPE "invoice_event_type" AS ENUM ('created', 'status_changed', 'edited');

CREATE TABLE "invoice_events" (
    "id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "type" "invoice_event_type" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "actor" VARCHAR(20) NOT NULL DEFAULT 'user',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "invoice_events_invoice_id_idx" ON "invoice_events"("invoice_id");
CREATE INDEX "invoice_events_created_at_idx" ON "invoice_events"("created_at");

ALTER TABLE "invoice_events" ADD CONSTRAINT "invoice_events_invoice_id_fkey"
    FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
