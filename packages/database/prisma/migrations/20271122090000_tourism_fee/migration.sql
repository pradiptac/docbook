-- Medical tourism T5: the coordination fee of a trip. New table, one new column.
-- CreateEnum
CREATE TYPE "TourismFeeState" AS ENUM ('PENDING', 'PAID', 'VOID', 'REFUND_DUE', 'REFUND_SENDING', 'REFUND_FAILED', 'REFUNDED');

-- AlterEnum
ALTER TYPE "PaymentPurpose" ADD VALUE 'COORDINATION_FEE';

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "tourismFeeId" TEXT;

-- CreateTable
CREATE TABLE "tourism_fee" (
    "id" TEXT NOT NULL,
    "caseId" TEXT,
    "patientUserId" TEXT NOT NULL,
    "feePaise" INTEGER NOT NULL,
    "gstPaise" INTEGER NOT NULL,
    "gstRateBps" INTEGER NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "refundNewPct" INTEGER NOT NULL,
    "refundPlanningPct" INTEGER NOT NULL,
    "refundConfirmedPct" INTEGER NOT NULL,
    "textVersion" TEXT NOT NULL,
    "textLanguage" TEXT NOT NULL,
    "agreedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "state" "TourismFeeState" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "refundStage" TEXT,
    "refundPct" INTEGER,
    "refundDuePaise" INTEGER,
    "refundStateAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_fee_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tourism_fee_caseId_idx" ON "tourism_fee"("caseId");

-- CreateIndex
CREATE INDEX "tourism_fee_patientUserId_idx" ON "tourism_fee"("patientUserId");

-- CreateIndex
CREATE INDEX "tourism_fee_state_refundStateAt_idx" ON "tourism_fee"("state", "refundStateAt");

-- CreateIndex
CREATE INDEX "payment_tourismFeeId_idx" ON "payment"("tourismFeeId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_tourismFeeId_fkey" FOREIGN KEY ("tourismFeeId") REFERENCES "tourism_fee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_fee" ADD CONSTRAINT "tourism_fee_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_fee" ADD CONSTRAINT "tourism_fee_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- At most one fee of a case is being paid or paid.
CREATE UNIQUE INDEX "tourism_fee_one_active_key" ON "tourism_fee"("caseId") WHERE "state" IN ('PENDING', 'PAID');

-- Whole paise that add up, shares of 0 to 100, and never more back than was paid.
ALTER TABLE "tourism_fee" ADD CONSTRAINT "tourism_fee_money_check" CHECK (
  "feePaise" > 0 AND "gstPaise" >= 0 AND "gstRateBps" >= 0
  AND "totalPaise" = "feePaise" + "gstPaise"
  AND "refundNewPct" BETWEEN 0 AND 100
  AND "refundPlanningPct" BETWEEN 0 AND 100
  AND "refundConfirmedPct" BETWEEN 0 AND 100
  AND ("refundPct" IS NULL OR "refundPct" BETWEEN 0 AND 100)
  AND ("refundDuePaise" IS NULL OR "refundDuePaise" BETWEEN 0 AND "totalPaise")
);
