-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "code" VARCHAR(20),
ADD COLUMN     "next_invoice_seq" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "invoice_prefix" VARCHAR(10) NOT NULL DEFAULT 'INV';
