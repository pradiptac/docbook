-- AlterTable
ALTER TABLE "vital_reading" ADD COLUMN     "clinicId" TEXT,
ADD COLUMN     "doctorProfileId" TEXT,
ADD COLUMN     "recordedAs" TEXT,
ADD COLUMN     "recordedByName" TEXT,
ADD COLUMN     "recordedByUserId" TEXT;

-- CreateIndex
CREATE INDEX "vital_reading_doctorProfileId_ownerUserId_takenAt_idx" ON "vital_reading"("doctorProfileId", "ownerUserId", "takenAt");

-- CreateIndex
CREATE INDEX "vital_reading_clinicId_ownerUserId_takenAt_idx" ON "vital_reading"("clinicId", "ownerUserId", "takenAt");
