-- Per-invoice currency override (nullable; NULL means use the user's default).
ALTER TABLE "invoices" ADD COLUMN "currency" VARCHAR(3);
