-- AlterTable
ALTER TABLE "breathe_plan" ADD COLUMN     "reviewedByDoctorId" TEXT,
ADD COLUMN     "reviewedDay" TEXT,
ADD COLUMN     "startedByDoctorId" TEXT;

-- CreateTable
CREATE TABLE "breathe_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "breathe_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "breathe_call_doctorProfileId_createdAt_idx" ON "breathe_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "breathe_call_patientUserId_createdAt_idx" ON "breathe_call"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "breathe_plan_startedByDoctorId_idx" ON "breathe_plan"("startedByDoctorId");
