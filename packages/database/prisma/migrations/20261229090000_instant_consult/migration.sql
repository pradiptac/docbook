-- Phase A: instant consult pool, chat room and free follow-up window.

-- CreateEnum
CREATE TYPE "InstantConsultStatus" AS ENUM ('PENDING_PAYMENT', 'QUEUED', 'ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "AppointmentSource" ADD VALUE 'INSTANT';

-- AlterEnum
ALTER TYPE "PaymentPurpose" ADD VALUE 'INSTANT_CONSULT';

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "followUpFreeDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "instantConsultEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "instantEndMin" INTEGER,
ADD COLUMN     "instantFeePaise" INTEGER,
ADD COLUMN     "instantOnlineUntil" TIMESTAMP(3),
ADD COLUMN     "instantStartMin" INTEGER;

-- AlterTable
ALTER TABLE "health_concern" ADD COLUMN     "instantFeePaise" INTEGER;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "instantConsultId" TEXT;

-- AlterTable
ALTER TABLE "speciality" ADD COLUMN     "instantFeePaise" INTEGER;

-- CreateTable
CREATE TABLE "instant_consult" (
    "id" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "specialityId" TEXT NOT NULL,
    "concernId" TEXT,
    "symptoms" TEXT,
    "status" "InstantConsultStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "feePaise" INTEGER NOT NULL,
    "doctorSharePaise" INTEGER NOT NULL DEFAULT 0,
    "platformFeePaise" INTEGER NOT NULL DEFAULT 0,
    "doctorProfileId" TEXT,
    "appointmentId" TEXT,
    "activeKey" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "queuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "followUpUntil" TIMESTAMP(3),
    "summary" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "instant_consult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consult_message" (
    "id" TEXT NOT NULL,
    "consultId" TEXT NOT NULL,
    "senderUserId" TEXT,
    "fromDoctor" BOOLEAN NOT NULL DEFAULT false,
    "kind" TEXT NOT NULL DEFAULT 'text',
    "body" TEXT,
    "objectKey" TEXT,
    "fileName" TEXT,
    "contentType" TEXT,
    "sizeBytes" INTEGER,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consult_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "instant_consult_appointmentId_key" ON "instant_consult"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "instant_consult_activeKey_key" ON "instant_consult"("activeKey");

-- CreateIndex
CREATE UNIQUE INDEX "instant_consult_idempotencyKey_key" ON "instant_consult"("idempotencyKey");

-- CreateIndex
CREATE INDEX "instant_consult_status_specialityId_queuedAt_idx" ON "instant_consult"("status", "specialityId", "queuedAt");

-- CreateIndex
CREATE INDEX "instant_consult_status_expiresAt_idx" ON "instant_consult"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "instant_consult_doctorProfileId_status_idx" ON "instant_consult"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "instant_consult_patientUserId_createdAt_idx" ON "instant_consult"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "consult_message_consultId_createdAt_idx" ON "consult_message"("consultId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_instantConsultId_idx" ON "payment"("instantConsultId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_instantConsultId_fkey" FOREIGN KEY ("instantConsultId") REFERENCES "instant_consult"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_concernId_fkey" FOREIGN KEY ("concernId") REFERENCES "health_concern"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "instant_consult" ADD CONSTRAINT "instant_consult_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consult_message" ADD CONSTRAINT "consult_message_consultId_fkey" FOREIGN KEY ("consultId") REFERENCES "instant_consult"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Instant consult appointments keep their real start/end for the record but
-- never block the doctor's calendar: their overlap range is empty. The enum
-- value is compared as text inside the trigger body, which runs later, so it
-- is safe in the same migration that adds the value.
CREATE OR REPLACE FUNCTION appointment_set_during()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW."source"::text = 'INSTANT' THEN
    NEW.during := 'empty'::tstzrange;
  ELSE
    NEW.during := tstzrange(NEW."startsAt", NEW."endsAt", '[)');
  END IF;
  RETURN NEW;
END;
$$;
