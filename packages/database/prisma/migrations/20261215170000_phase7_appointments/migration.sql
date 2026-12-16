-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('HELD', 'PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'COMPLETED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "AppointmentPaymentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'PAID', 'FAILED', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED');

-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '7';

-- AlterTable
ALTER TABLE "clinic_doctor_schedule" ADD COLUMN "advanceBookingDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN "bookingNoticeHours" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN "slotDurationMin" INTEGER NOT NULL DEFAULT 30;

-- CreateTable
CREATE TABLE "appointment" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "practiceLocationId" TEXT,
    "associationId" TEXT,
    "clinicBranchId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "status" "AppointmentStatus" NOT NULL,
    "paymentStatus" "AppointmentPaymentStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "feePaise" INTEGER,
    "expiresAt" TIMESTAMP(3),
    "idempotencyKey" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment_status_history" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "fromStatus" "AppointmentStatus",
    "toStatus" "AppointmentStatus" NOT NULL,
    "actorId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_exception" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "practiceLocationId" TEXT,
    "associationId" TEXT,
    "date" DATE NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT true,
    "startMinute" INTEGER,
    "endMinute" INTEGER,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_exception_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "appointment_idempotencyKey_key" ON "appointment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "appointment_doctorProfileId_startsAt_idx" ON "appointment"("doctorProfileId", "startsAt");

-- CreateIndex
CREATE INDEX "appointment_patientUserId_startsAt_idx" ON "appointment"("patientUserId", "startsAt");

-- CreateIndex
CREATE INDEX "appointment_status_expiresAt_idx" ON "appointment"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "appointment_practiceLocationId_idx" ON "appointment"("practiceLocationId");

-- CreateIndex
CREATE INDEX "appointment_associationId_idx" ON "appointment"("associationId");

-- CreateIndex
CREATE INDEX "appointment_status_history_appointmentId_idx" ON "appointment_status_history"("appointmentId");

-- CreateIndex
CREATE INDEX "appointment_status_history_createdAt_idx" ON "appointment_status_history"("createdAt");

-- CreateIndex
CREATE INDEX "schedule_exception_doctorProfileId_date_idx" ON "schedule_exception"("doctorProfileId", "date");

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_practiceLocationId_fkey" FOREIGN KEY ("practiceLocationId") REFERENCES "doctor_practice_location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "clinic_doctor_association"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_clinicBranchId_fkey" FOREIGN KEY ("clinicBranchId") REFERENCES "clinic_branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_status_history" ADD CONSTRAINT "appointment_status_history_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_practiceLocationId_fkey" FOREIGN KEY ("practiceLocationId") REFERENCES "doctor_practice_location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "clinic_doctor_association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exclusion: no overlapping active holds/confirmed appointments for the same doctor.
-- tstzrange(...) is STABLE (not IMMUTABLE), so a generated column is rejected.
-- Maintain `during` with a BEFORE INSERT/UPDATE trigger instead.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "appointment" ADD COLUMN "during" tstzrange;

CREATE OR REPLACE FUNCTION appointment_set_during()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.during := tstzrange(NEW."startsAt", NEW."endsAt", '[)');
  RETURN NEW;
END;
$$;

CREATE TRIGGER appointment_during_biu
  BEFORE INSERT OR UPDATE OF "startsAt", "endsAt"
  ON "appointment"
  FOR EACH ROW
  EXECUTE FUNCTION appointment_set_during();

-- Empty table at migrate time; NOT NULL is safe once the trigger exists for future writes.
UPDATE "appointment" SET "during" = tstzrange("startsAt", "endsAt", '[)') WHERE "during" IS NULL;
ALTER TABLE "appointment" ALTER COLUMN "during" SET NOT NULL;

ALTER TABLE "appointment"
  ADD CONSTRAINT "appointment_no_overlap_per_doctor"
  EXCLUDE USING gist (
    "doctorProfileId" WITH =,
    "during" WITH &&
  )
  WHERE (status IN ('HELD', 'PENDING_CONFIRMATION', 'CONFIRMED'));
