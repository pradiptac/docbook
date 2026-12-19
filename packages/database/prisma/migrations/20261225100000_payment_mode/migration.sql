-- CreateEnum
CREATE TYPE "PaymentMode" AS ENUM ('ONLINE', 'ONLINE_OR_IN_HAND', 'IN_HAND');

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "paymentMode" "PaymentMode" NOT NULL DEFAULT 'IN_HAND';

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "paymentMode" "PaymentMode" NOT NULL DEFAULT 'IN_HAND';
