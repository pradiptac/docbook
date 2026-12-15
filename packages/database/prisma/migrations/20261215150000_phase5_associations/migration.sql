-- CreateEnum
CREATE TYPE "AssociationStatus" AS ENUM ('INVITED', 'REQUESTED', 'ACTIVE', 'REJECTED', 'CANCELLED', 'ENDED', 'SUSPENDED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AssociationType" AS ENUM ('VISITING', 'PERMANENT', 'CONSULTANT', 'OTHER');

-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '5';

-- CreateTable
CREATE TABLE "clinic_doctor_association" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "clinicBranchId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "status" "AssociationStatus" NOT NULL,
    "type" "AssociationType" NOT NULL DEFAULT 'VISITING',
    "message" TEXT,
    "invitedByUserId" TEXT,
    "requestedByUserId" TEXT,
    "inviteTokenHash" TEXT,
    "expiresAt" TIMESTAMP(3),
    "respondedAt" TIMESTAMP(3),
    "activatedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinic_doctor_association_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "association_permission" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "canManageOwnSchedule" BOOLEAN NOT NULL DEFAULT true,
    "canViewBranchAppointments" BOOLEAN NOT NULL DEFAULT true,
    "canReceiveBookings" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "association_permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinic_doctor_schedule" (
    "id" TEXT NOT NULL,
    "associationId" TEXT NOT NULL,
    "weeklyAvailability" JSONB,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinic_doctor_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clinic_doctor_association_clinicId_status_idx" ON "clinic_doctor_association"("clinicId", "status");

-- CreateIndex
CREATE INDEX "clinic_doctor_association_doctorProfileId_status_idx" ON "clinic_doctor_association"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "clinic_doctor_association_clinicBranchId_status_idx" ON "clinic_doctor_association"("clinicBranchId", "status");

-- CreateIndex
CREATE INDEX "clinic_doctor_association_expiresAt_idx" ON "clinic_doctor_association"("expiresAt");

-- Partial unique: one open association per doctor + branch
CREATE UNIQUE INDEX "clinic_doctor_association_open_doctor_branch_key"
ON "clinic_doctor_association" ("doctorProfileId", "clinicBranchId")
WHERE "status" IN ('INVITED', 'REQUESTED', 'ACTIVE');

-- CreateIndex
CREATE UNIQUE INDEX "association_permission_associationId_key" ON "association_permission"("associationId");

-- CreateIndex
CREATE INDEX "clinic_doctor_schedule_associationId_idx" ON "clinic_doctor_schedule"("associationId");

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_clinicBranchId_fkey" FOREIGN KEY ("clinicBranchId") REFERENCES "clinic_branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "association_permission" ADD CONSTRAINT "association_permission_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "clinic_doctor_association"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_doctor_schedule" ADD CONSTRAINT "clinic_doctor_schedule_associationId_fkey" FOREIGN KEY ("associationId") REFERENCES "clinic_doctor_association"("id") ON DELETE CASCADE ON UPDATE CASCADE;
