-- CreateEnum
CREATE TYPE "discount_type" AS ENUM ('none', 'percentage', 'fixed');

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "discount_type" "discount_type" NOT NULL DEFAULT 'none',
ADD COLUMN     "discount_value" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "tax_rate" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "terms" TEXT;
