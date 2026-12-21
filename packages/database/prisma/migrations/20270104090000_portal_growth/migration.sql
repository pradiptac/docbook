-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID', 'ON_HOLD');

-- CreateEnum
CREATE TYPE "RefillStatus" AS ENUM ('REQUESTED', 'APPROVED', 'DECLINED');

-- AlterEnum
ALTER TYPE "AppointmentModality" ADD VALUE 'HOME_VISIT';

-- AlterTable

-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "patientConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "visitAddress" TEXT,
ADD COLUMN     "visitPincode" TEXT;

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "acceptedInsurerIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "acceptedInsurerIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "homeVisitFeePaise" INTEGER,
ADD COLUMN     "homeVisitPincodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "offersHomeVisits" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "lab_test" ADD COLUMN     "audience" TEXT,
ADD COLUMN     "reviewIncluded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "medicine_reminder" ADD COLUMN     "lowStockNudgedAt" TIMESTAMP(3),
ADD COLUMN     "pillsLeft" INTEGER,
ADD COLUMN     "refillAtPills" INTEGER NOT NULL DEFAULT 5;

-- AlterTable
ALTER TABLE "notification_preference" ADD COLUMN     "lastAdminDigestAt" TIMESTAMP(3),
ADD COLUMN     "lastProfileNudgeAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "settlementId" TEXT;

-- CreateTable
CREATE TABLE "payout_account" (
    "id" TEXT NOT NULL,
    "payeeKind" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "accountName" TEXT NOT NULL,
    "accountNumberEnc" TEXT,
    "accountLast4" TEXT,
    "ifsc" TEXT,
    "upiId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payout_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_settlement" (
    "id" TEXT NOT NULL,
    "payeeKind" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "paymentCount" INTEGER NOT NULL,
    "grossPaise" INTEGER NOT NULL,
    "platformFeePaise" INTEGER NOT NULL,
    "gstOnFeePaise" INTEGER NOT NULL,
    "refundsPaise" INTEGER NOT NULL,
    "netPaise" INTEGER NOT NULL,
    "status" "SettlementStatus" NOT NULL DEFAULT 'DRAFT',
    "reference" TEXT,
    "note" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insurance_provider" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'insurer',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "insurance_provider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_insurance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "providerId" TEXT NOT NULL,
    "policyNumberEnc" TEXT,
    "policyLast4" TEXT,
    "holderName" TEXT,
    "validUntil" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_insurance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refill_request" (
    "id" TEXT NOT NULL,
    "reminderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "medicineName" TEXT NOT NULL,
    "note" TEXT,
    "status" "RefillStatus" NOT NULL DEFAULT 'REQUESTED',
    "doctorNote" TEXT,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refill_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_share_link" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "label" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "lastViewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_share_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payout_account_doctorProfileId_key" ON "payout_account"("doctorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "payout_account_clinicId_key" ON "payout_account"("clinicId");

-- CreateIndex
CREATE INDEX "provider_settlement_doctorProfileId_periodStart_idx" ON "provider_settlement"("doctorProfileId", "periodStart");

-- CreateIndex
CREATE INDEX "provider_settlement_clinicId_periodStart_idx" ON "provider_settlement"("clinicId", "periodStart");

-- CreateIndex
CREATE INDEX "provider_settlement_status_createdAt_idx" ON "provider_settlement"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "insurance_provider_name_key" ON "insurance_provider"("name");

-- CreateIndex
CREATE UNIQUE INDEX "insurance_provider_slug_key" ON "insurance_provider"("slug");

-- CreateIndex
CREATE INDEX "insurance_provider_isActive_sortOrder_idx" ON "insurance_provider"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "patient_insurance_userId_idx" ON "patient_insurance"("userId");

-- CreateIndex
CREATE INDEX "refill_request_doctorProfileId_status_createdAt_idx" ON "refill_request"("doctorProfileId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "refill_request_userId_createdAt_idx" ON "refill_request"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "health_share_link_tokenHash_key" ON "health_share_link"("tokenHash");

-- CreateIndex
CREATE INDEX "health_share_link_userId_createdAt_idx" ON "health_share_link"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_settlementId_idx" ON "payment"("settlementId");

-- AddForeignKey
ALTER TABLE "patient_insurance" ADD CONSTRAINT "patient_insurance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_insurance" ADD CONSTRAINT "patient_insurance_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "insurance_provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refill_request" ADD CONSTRAINT "refill_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_share_link" ADD CONSTRAINT "health_share_link_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

