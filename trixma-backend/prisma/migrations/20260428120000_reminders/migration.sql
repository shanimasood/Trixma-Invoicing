ALTER TYPE "invoice_event_type" ADD VALUE IF NOT EXISTS 'reminder_sent';

CREATE TYPE "reminder_kind" AS ENUM ('before_due', 'after_due');

CREATE TABLE "reminder_rules" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "reminder_kind" NOT NULL,
    "days_offset" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "reminder_rules_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "reminder_rules_user_id_active_idx" ON "reminder_rules"("user_id", "active");

ALTER TABLE "reminder_rules" ADD CONSTRAINT "reminder_rules_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
