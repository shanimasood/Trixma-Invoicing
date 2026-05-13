CREATE TYPE "recurring_cadence" AS ENUM ('weekly', 'monthly', 'quarterly', 'yearly');

CREATE TABLE "recurring_invoices" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discount_type" "discount_type" NOT NULL DEFAULT 'none',
    "discount_value" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "terms" TEXT,
    "notes" TEXT,
    "items" JSONB NOT NULL DEFAULT '[]',
    "cadence" "recurring_cadence" NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "next_run_at" DATE NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_run_at" TIMESTAMPTZ,
    "last_invoice_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "recurring_invoices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "recurring_invoices_user_id_idx" ON "recurring_invoices"("user_id");
CREATE INDEX "recurring_invoices_active_next_run_at_idx" ON "recurring_invoices"("active", "next_run_at");

ALTER TABLE "recurring_invoices" ADD CONSTRAINT "recurring_invoices_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "recurring_invoices" ADD CONSTRAINT "recurring_invoices_client_id_fkey"
    FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
