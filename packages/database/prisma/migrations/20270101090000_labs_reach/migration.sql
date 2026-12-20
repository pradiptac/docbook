-- CreateEnum
CREATE TYPE "LabItemKind" AS ENUM ('TEST', 'PACKAGE');

-- CreateEnum
CREATE TYPE "LabCollectionMode" AS ENUM ('HOME', 'LAB_VISIT');

-- CreateEnum
CREATE TYPE "LabBookingStatus" AS ENUM ('PENDING_PAYMENT', 'BOOKED', 'SAMPLE_COLLECTED', 'PROCESSING', 'REPORT_READY', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReachCampaignStatus" AS ENUM ('PENDING_PAYMENT', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "CouponScope" ADD VALUE 'LAB_TESTS';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentPurpose" ADD VALUE 'LAB_TEST';
ALTER TYPE "PaymentPurpose" ADD VALUE 'REACH_PACKAGE';

-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "bookingChannel" TEXT,
ADD COLUMN     "bookingChannelRef" TEXT;

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "embedDomains" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "isLab" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "labCollectionFeePaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "labCollectionPincodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "labNoticeHours" INTEGER NOT NULL DEFAULT 2;

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "embedDomains" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "labBookingId" TEXT,
ADD COLUMN     "reachCampaignId" TEXT;

-- CreateTable
CREATE TABLE "lab_test" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" "LabItemKind" NOT NULL DEFAULT 'TEST',
    "name" TEXT NOT NULL,
    "description" TEXT,
    "includes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pricePaise" INTEGER NOT NULL,
    "preparation" TEXT,
    "turnaroundHours" INTEGER NOT NULL DEFAULT 24,
    "sampleType" TEXT NOT NULL DEFAULT 'blood',
    "homeCollection" BOOLEAN NOT NULL DEFAULT true,
    "concernIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_collection_window" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "mode" "LabCollectionMode" NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 4,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_collection_window_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_booking" (
    "id" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "clinicId" TEXT NOT NULL,
    "clinicBranchId" TEXT,
    "status" "LabBookingStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "mode" "LabCollectionMode" NOT NULL,
    "windowId" TEXT,
    "slotStart" TIMESTAMP(3) NOT NULL,
    "slotEnd" TIMESTAMP(3) NOT NULL,
    "addressLine" TEXT,
    "pincode" TEXT,
    "contactPhone" TEXT,
    "itemsPaise" INTEGER NOT NULL,
    "collectionFeePaise" INTEGER NOT NULL DEFAULT 0,
    "discountPaise" INTEGER NOT NULL DEFAULT 0,
    "creditPaise" INTEGER NOT NULL DEFAULT 0,
    "totalPaise" INTEGER NOT NULL,
    "couponCode" TEXT,
    "suggestionId" TEXT,
    "notes" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "sampleCollectedAt" TIMESTAMP(3),
    "processingAt" TIMESTAMP(3),
    "reportReadyAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelReason" TEXT,
    "reportRecordId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_booking_item" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "labTestId" TEXT,
    "kind" "LabItemKind" NOT NULL DEFAULT 'TEST',
    "name" TEXT NOT NULL,
    "pricePaise" INTEGER NOT NULL,

    CONSTRAINT "lab_booking_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_booking_status_history" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "fromStatus" "LabBookingStatus",
    "toStatus" "LabBookingStatus" NOT NULL,
    "actorId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_booking_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_suggestion" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "clinicId" TEXT NOT NULL,
    "testIds" TEXT[],
    "note" TEXT,
    "bookingId" TEXT,
    "bookedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_suggestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reach_package" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "views" INTEGER NOT NULL,
    "pricePaise" INTEGER NOT NULL,
    "city" TEXT,
    "specialityId" TEXT,
    "validityDays" INTEGER NOT NULL DEFAULT 90,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reach_package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reach_campaign" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "city" TEXT,
    "specialityId" TEXT,
    "viewsPurchased" INTEGER NOT NULL,
    "viewsDelivered" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "pricePaise" INTEGER NOT NULL,
    "status" "ReachCampaignStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reach_campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_stat_day" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "placement" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL DEFAULT '',
    "day" DATE NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "listing_stat_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reach_report_log" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reach_report_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wellness_reminder" (
    "userId" TEXT NOT NULL,
    "waterOn" BOOLEAN NOT NULL DEFAULT false,
    "waterEveryMin" INTEGER NOT NULL DEFAULT 120,
    "moveOn" BOOLEAN NOT NULL DEFAULT false,
    "moveEveryMin" INTEGER NOT NULL DEFAULT 60,
    "dayStartMin" INTEGER NOT NULL DEFAULT 480,
    "dayEndMin" INTEGER NOT NULL DEFAULT 1260,
    "checkupOn" BOOLEAN NOT NULL DEFAULT false,
    "checkupEveryMonths" INTEGER NOT NULL DEFAULT 12,
    "quietStartMin" INTEGER,
    "quietEndMin" INTEGER,
    "lastWaterAt" TIMESTAMP(3),
    "lastMoveAt" TIMESTAMP(3),
    "checkupNudgedFor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wellness_reminder_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_test_slug_key" ON "lab_test"("slug");

-- CreateIndex
CREATE INDEX "lab_test_isActive_kind_idx" ON "lab_test"("isActive", "kind");

-- CreateIndex
CREATE INDEX "lab_test_clinicId_isActive_idx" ON "lab_test"("clinicId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "lab_test_clinicId_name_key" ON "lab_test"("clinicId", "name");

-- CreateIndex
CREATE INDEX "lab_collection_window_clinicId_mode_weekday_idx" ON "lab_collection_window"("clinicId", "mode", "weekday");

-- CreateIndex
CREATE UNIQUE INDEX "lab_booking_idempotencyKey_key" ON "lab_booking"("idempotencyKey");

-- CreateIndex
CREATE INDEX "lab_booking_patientUserId_createdAt_idx" ON "lab_booking"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "lab_booking_clinicId_status_slotStart_idx" ON "lab_booking"("clinicId", "status", "slotStart");

-- CreateIndex
CREATE INDEX "lab_booking_windowId_slotStart_idx" ON "lab_booking"("windowId", "slotStart");

-- CreateIndex
CREATE INDEX "lab_booking_status_createdAt_idx" ON "lab_booking"("status", "createdAt");

-- CreateIndex
CREATE INDEX "lab_booking_item_bookingId_idx" ON "lab_booking_item"("bookingId");

-- CreateIndex
CREATE INDEX "lab_booking_status_history_bookingId_createdAt_idx" ON "lab_booking_status_history"("bookingId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "lab_suggestion_token_key" ON "lab_suggestion"("token");

-- CreateIndex
CREATE INDEX "lab_suggestion_appointmentId_idx" ON "lab_suggestion"("appointmentId");

-- CreateIndex
CREATE INDEX "lab_suggestion_patientUserId_createdAt_idx" ON "lab_suggestion"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "reach_package_isActive_sortOrder_idx" ON "reach_package"("isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "reach_campaign_idempotencyKey_key" ON "reach_campaign"("idempotencyKey");

-- CreateIndex
CREATE INDEX "reach_campaign_status_city_specialityId_idx" ON "reach_campaign"("status", "city", "specialityId");

-- CreateIndex
CREATE INDEX "reach_campaign_doctorProfileId_status_idx" ON "reach_campaign"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "listing_stat_day_day_idx" ON "listing_stat_day"("day");

-- CreateIndex
CREATE UNIQUE INDEX "listing_stat_day_doctorProfileId_placement_campaignId_day_key" ON "listing_stat_day"("doctorProfileId", "placement", "campaignId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "reach_report_log_doctorProfileId_month_key" ON "reach_report_log"("doctorProfileId", "month");

-- CreateIndex
CREATE INDEX "wellness_reminder_waterOn_idx" ON "wellness_reminder"("waterOn");

-- CreateIndex
CREATE INDEX "wellness_reminder_moveOn_idx" ON "wellness_reminder"("moveOn");

-- CreateIndex
CREATE INDEX "wellness_reminder_checkupOn_idx" ON "wellness_reminder"("checkupOn");

-- CreateIndex
CREATE INDEX "appointment_bookingChannel_createdAt_idx" ON "appointment"("bookingChannel", "createdAt");

-- CreateIndex
CREATE INDEX "clinic_isLab_idx" ON "clinic"("isLab");

-- CreateIndex
CREATE INDEX "payment_labBookingId_idx" ON "payment"("labBookingId");

-- CreateIndex
CREATE INDEX "payment_reachCampaignId_idx" ON "payment"("reachCampaignId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_labBookingId_fkey" FOREIGN KEY ("labBookingId") REFERENCES "lab_booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_reachCampaignId_fkey" FOREIGN KEY ("reachCampaignId") REFERENCES "reach_campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_test" ADD CONSTRAINT "lab_test_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_collection_window" ADD CONSTRAINT "lab_collection_window_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_booking" ADD CONSTRAINT "lab_booking_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_booking" ADD CONSTRAINT "lab_booking_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_booking_item" ADD CONSTRAINT "lab_booking_item_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "lab_booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_booking_status_history" ADD CONSTRAINT "lab_booking_status_history_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "lab_booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_suggestion" ADD CONSTRAINT "lab_suggestion_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_suggestion" ADD CONSTRAINT "lab_suggestion_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lab_suggestion" ADD CONSTRAINT "lab_suggestion_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reach_package" ADD CONSTRAINT "reach_package_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reach_campaign" ADD CONSTRAINT "reach_campaign_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reach_campaign" ADD CONSTRAINT "reach_campaign_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "reach_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_stat_day" ADD CONSTRAINT "listing_stat_day_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wellness_reminder" ADD CONSTRAINT "wellness_reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
