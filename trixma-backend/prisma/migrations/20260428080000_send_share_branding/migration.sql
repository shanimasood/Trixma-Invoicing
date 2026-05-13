-- Branding columns on User.
ALTER TABLE "users"
  ADD COLUMN "logo_url"    TEXT,
  ADD COLUMN "brand_color" VARCHAR(9);

-- Public-link token on Invoice. Nullable: lazily generated when the user
-- first shares the invoice. Unique so the token alone identifies the row.
ALTER TABLE "invoices"
  ADD COLUMN "public_token" VARCHAR(64);

CREATE UNIQUE INDEX "invoices_public_token_key"
  ON "invoices"("public_token")
  WHERE "public_token" IS NOT NULL;

-- Activity-log events for the send/share flow.
ALTER TYPE "invoice_event_type" ADD VALUE IF NOT EXISTS 'sent';
ALTER TYPE "invoice_event_type" ADD VALUE IF NOT EXISTS 'viewed';
