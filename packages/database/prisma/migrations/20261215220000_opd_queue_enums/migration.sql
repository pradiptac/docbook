-- Clinic OPD / walk-in queue: enum values + columns
-- Enum ADD VALUE must commit before constraint SQL that references the new labels.
ALTER TYPE "AppointmentStatus" ADD VALUE IF NOT EXISTS 'CHECKED_IN';
ALTER TYPE "AppointmentStatus" ADD VALUE IF NOT EXISTS 'IN_CONSULTATION';

CREATE TYPE "AppointmentSource" AS ENUM ('SLOT', 'WALK_IN');

ALTER TABLE "appointment"
  ADD COLUMN "source" "AppointmentSource" NOT NULL DEFAULT 'SLOT',
  ADD COLUMN "tokenNumber" INTEGER,
  ADD COLUMN "queueDate" DATE,
  ADD COLUMN "checkedInAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3);

CREATE INDEX "appointment_clinicBranchId_queueDate_idx"
  ON "appointment"("clinicBranchId", "queueDate");

CREATE INDEX "appointment_doctorProfileId_queueDate_idx"
  ON "appointment"("doctorProfileId", "queueDate");

CREATE UNIQUE INDEX "appointment_token_doctor_day_branch_key"
  ON "appointment" ("doctorProfileId", "queueDate", "tokenNumber", "clinicBranchId")
  WHERE "tokenNumber" IS NOT NULL AND "clinicBranchId" IS NOT NULL;

CREATE UNIQUE INDEX "appointment_token_doctor_day_location_key"
  ON "appointment" ("doctorProfileId", "queueDate", "tokenNumber", "practiceLocationId")
  WHERE "tokenNumber" IS NOT NULL AND "practiceLocationId" IS NOT NULL;
