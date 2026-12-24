-- CreateEnum
CREATE TYPE "SecondOpinionStatus" AS ENUM ('PENDING_PAYMENT', 'OPEN', 'ANSWERED', 'DECLINED', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "PaymentPurpose" ADD VALUE 'SECOND_OPINION';


-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "secondOpinionFeePaise" INTEGER;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "secondOpinionId" TEXT;

-- CreateTable
CREATE TABLE "second_opinion" (
    "id" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "doctorProfileId" TEXT NOT NULL,
    "status" "SecondOpinionStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "question" TEXT NOT NULL,
    "recordIds" TEXT[],
    "feePaise" INTEGER NOT NULL,
    "doctorSharePaise" INTEGER NOT NULL,
    "platformFeePaise" INTEGER NOT NULL,
    "answer" TEXT,
    "suggestVisit" BOOLEAN NOT NULL DEFAULT false,
    "declineReason" TEXT,
    "paidAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "answeredAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "second_opinion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "second_opinion_idempotencyKey_key" ON "second_opinion"("idempotencyKey");

-- CreateIndex
CREATE INDEX "second_opinion_patientUserId_createdAt_idx" ON "second_opinion"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "second_opinion_doctorProfileId_status_idx" ON "second_opinion"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "second_opinion_status_dueAt_idx" ON "second_opinion"("status", "dueAt");

-- CreateIndex
CREATE INDEX "payment_secondOpinionId_idx" ON "payment"("secondOpinionId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_secondOpinionId_fkey" FOREIGN KEY ("secondOpinionId") REFERENCES "second_opinion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "second_opinion" ADD CONSTRAINT "second_opinion_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "second_opinion" ADD CONSTRAINT "second_opinion_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
