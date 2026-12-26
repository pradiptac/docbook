-- AlterTable
ALTER TABLE "mind_plan" ADD COLUMN     "shareDoctors" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "startedByDoctorId" TEXT;

-- CreateTable
CREATE TABLE "mind_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mind_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mind_call_doctorProfileId_createdAt_idx" ON "mind_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "mind_call_patientUserId_createdAt_idx" ON "mind_call"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "mind_plan_startedByDoctorId_idx" ON "mind_plan"("startedByDoctorId");

