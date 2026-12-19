-- Phase B: patient care plans (allowance-based instant consults paid from a
-- plan pool), coupons with race-safe redemptions, and referral credit with an
-- audit ledger.

-- CreateEnum
CREATE TYPE "CarePlanPeriod" AS ENUM ('MONTHLY', 'QUARTERLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "CarePlanSubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "CarePlanPayoutStatus" AS ENUM ('ACCRUED', 'PAID', 'VOID');

-- CreateEnum
CREATE TYPE "CouponKind" AS ENUM ('PERCENT', 'FLAT');

-- CreateEnum
CREATE TYPE "CouponScope" AS ENUM ('ALL', 'SPECIALITIES', 'DOCTORS', 'INSTANT_CONSULT', 'APPOINTMENTS');

-- CreateEnum
CREATE TYPE "CouponRedemptionStatus" AS ENUM ('RESERVED', 'CONFIRMED', 'RELEASED');

-- CreateEnum
CREATE TYPE "ReferralStatus" AS ENUM ('PENDING', 'REWARDED', 'BLOCKED', 'REVERSED');

-- CreateEnum
CREATE TYPE "CreditEntryKind" AS ENUM ('EARN', 'SPEND', 'EXPIRE', 'REVERSE');

-- AlterEnum
ALTER TYPE "PaymentPurpose" ADD VALUE 'CARE_PLAN';

-- AlterTable
ALTER TABLE "instant_consult" ADD COLUMN     "carePlanSubscriptionId" TEXT;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "carePlanSubscriptionId" TEXT,
ADD COLUMN     "couponCode" TEXT,
ADD COLUMN     "creditPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "discountPaise" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "care_plan" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "pricePaise" INTEGER NOT NULL,
    "period" "CarePlanPeriod" NOT NULL DEFAULT 'MONTHLY',
    "membersCovered" INTEGER NOT NULL DEFAULT 1,
    "consultsPerMonth" INTEGER NOT NULL,
    "consultsPerDay" INTEGER NOT NULL,
    "specialityIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_subscription" (
    "id" TEXT NOT NULL,
    "carePlanId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "CarePlanSubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "coveredMemberIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "providerSubscriptionId" TEXT,
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "activeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_plan_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_usage" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "instantConsultId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "dayKey" TEXT NOT NULL,
    "monthKey" TEXT NOT NULL,
    "counted" BOOLEAN NOT NULL DEFAULT true,
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_plan_usage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_plan_payout" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "instantConsultId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "status" "CarePlanPayoutStatus" NOT NULL DEFAULT 'ACCRUED',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_plan_payout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "kind" "CouponKind" NOT NULL,
    "value" INTEGER NOT NULL,
    "maxDiscountPaise" INTEGER,
    "totalLimit" INTEGER,
    "perUserLimit" INTEGER DEFAULT 1,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "firstVisitOnly" BOOLEAN NOT NULL DEFAULT false,
    "scope" "CouponScope" NOT NULL DEFAULT 'ALL',
    "specialityIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "doctorProfileIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupon_redemption" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "discountPaise" INTEGER NOT NULL,
    "status" "CouponRedemptionStatus" NOT NULL DEFAULT 'RESERVED',
    "releaseReason" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupon_redemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referral_code" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referral" (
    "id" TEXT NOT NULL,
    "inviterUserId" TEXT NOT NULL,
    "inviteeUserId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" "ReferralStatus" NOT NULL DEFAULT 'PENDING',
    "inviteePhone" TEXT,
    "blockedReason" TEXT,
    "qualifyingPaymentId" TEXT,
    "rewardedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_ledger_entry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "CreditEntryKind" NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "remainingPaise" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "referralId" TEXT,
    "paymentId" TEXT,
    "allocations" JSONB,
    "reversedAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "care_plan_code_key" ON "care_plan"("code");

-- CreateIndex
CREATE INDEX "care_plan_isActive_sortOrder_idx" ON "care_plan"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "care_plan_subscription_activeKey_key" ON "care_plan_subscription"("activeKey");

-- CreateIndex
CREATE INDEX "care_plan_subscription_userId_status_idx" ON "care_plan_subscription"("userId", "status");

-- CreateIndex
CREATE INDEX "care_plan_subscription_carePlanId_status_idx" ON "care_plan_subscription"("carePlanId", "status");

-- CreateIndex
CREATE INDEX "care_plan_subscription_providerSubscriptionId_idx" ON "care_plan_subscription"("providerSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "care_plan_usage_instantConsultId_key" ON "care_plan_usage"("instantConsultId");

-- CreateIndex
CREATE INDEX "care_plan_usage_subscriptionId_monthKey_counted_idx" ON "care_plan_usage"("subscriptionId", "monthKey", "counted");

-- CreateIndex
CREATE INDEX "care_plan_usage_subscriptionId_dayKey_counted_idx" ON "care_plan_usage"("subscriptionId", "dayKey", "counted");

-- CreateIndex
CREATE UNIQUE INDEX "care_plan_payout_instantConsultId_key" ON "care_plan_payout"("instantConsultId");

-- CreateIndex
CREATE INDEX "care_plan_payout_doctorProfileId_createdAt_idx" ON "care_plan_payout"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "care_plan_payout_status_createdAt_idx" ON "care_plan_payout"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_code_key" ON "coupon"("code");

-- CreateIndex
CREATE INDEX "coupon_isActive_idx" ON "coupon"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "coupon_redemption_paymentId_key" ON "coupon_redemption"("paymentId");

-- CreateIndex
CREATE INDEX "coupon_redemption_couponId_status_idx" ON "coupon_redemption"("couponId", "status");

-- CreateIndex
CREATE INDEX "coupon_redemption_userId_couponId_status_idx" ON "coupon_redemption"("userId", "couponId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "referral_code_userId_key" ON "referral_code"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "referral_code_code_key" ON "referral_code"("code");

-- CreateIndex
CREATE UNIQUE INDEX "referral_inviteeUserId_key" ON "referral"("inviteeUserId");

-- CreateIndex
CREATE INDEX "referral_inviterUserId_status_idx" ON "referral"("inviterUserId", "status");

-- CreateIndex
CREATE INDEX "referral_inviteePhone_idx" ON "referral"("inviteePhone");

-- CreateIndex
CREATE INDEX "credit_ledger_entry_userId_kind_expiresAt_idx" ON "credit_ledger_entry"("userId", "kind", "expiresAt");

-- CreateIndex
CREATE INDEX "credit_ledger_entry_paymentId_idx" ON "credit_ledger_entry"("paymentId");

-- CreateIndex
CREATE INDEX "credit_ledger_entry_referralId_idx" ON "credit_ledger_entry"("referralId");

-- CreateIndex
CREATE INDEX "instant_consult_carePlanSubscriptionId_idx" ON "instant_consult"("carePlanSubscriptionId");

-- CreateIndex
CREATE INDEX "payment_carePlanSubscriptionId_idx" ON "payment"("carePlanSubscriptionId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_carePlanSubscriptionId_fkey" FOREIGN KEY ("carePlanSubscriptionId") REFERENCES "care_plan_subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_carePlanSubscriptionId_fkey" FOREIGN KEY ("carePlanSubscriptionId") REFERENCES "care_plan_subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_subscription" ADD CONSTRAINT "care_plan_subscription_carePlanId_fkey" FOREIGN KEY ("carePlanId") REFERENCES "care_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_subscription" ADD CONSTRAINT "care_plan_subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_usage" ADD CONSTRAINT "care_plan_usage_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "care_plan_subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_usage" ADD CONSTRAINT "care_plan_usage_instantConsultId_fkey" FOREIGN KEY ("instantConsultId") REFERENCES "instant_consult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_payout" ADD CONSTRAINT "care_plan_payout_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "care_plan_subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_payout" ADD CONSTRAINT "care_plan_payout_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_plan_payout" ADD CONSTRAINT "care_plan_payout_instantConsultId_fkey" FOREIGN KEY ("instantConsultId") REFERENCES "instant_consult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemption" ADD CONSTRAINT "coupon_redemption_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "coupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemption" ADD CONSTRAINT "coupon_redemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_redemption" ADD CONSTRAINT "coupon_redemption_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral_code" ADD CONSTRAINT "referral_code_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral" ADD CONSTRAINT "referral_inviterUserId_fkey" FOREIGN KEY ("inviterUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral" ADD CONSTRAINT "referral_inviteeUserId_fkey" FOREIGN KEY ("inviteeUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_ledger_entry" ADD CONSTRAINT "credit_ledger_entry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Guards the service relies on.
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_used_count_check" CHECK ("usedCount" >= 0 AND ("totalLimit" IS NULL OR "usedCount" <= "totalLimit"));
ALTER TABLE "coupon" ADD CONSTRAINT "coupon_value_check" CHECK ("value" > 0 AND ("kind" <> 'PERCENT' OR "value" <= 100));
ALTER TABLE "care_plan" ADD CONSTRAINT "care_plan_limits_check" CHECK ("pricePaise" >= 0 AND "membersCovered" >= 1 AND "consultsPerMonth" >= 0 AND "consultsPerDay" >= 0);
ALTER TABLE "credit_ledger_entry" ADD CONSTRAINT "credit_ledger_remaining_check" CHECK ("remainingPaise" >= 0);
