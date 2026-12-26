-- AlterTable
ALTER TABLE "sugar_plan" ADD COLUMN     "startedByDoctorId" TEXT;

-- CreateTable
CREATE TABLE "sugar_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sugar_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sugar_call_doctorProfileId_createdAt_idx" ON "sugar_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "sugar_call_patientUserId_createdAt_idx" ON "sugar_call"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "sugar_plan_startedByDoctorId_idx" ON "sugar_plan"("startedByDoctorId");

