

-- AlterTable
ALTER TABLE "quit_plan" ADD COLUMN     "dependence" INTEGER,
ADD COLUMN     "dependenceAnswers" JSONB,
ADD COLUMN     "dependenceDay" TEXT,
ADD COLUMN     "startedByDoctorId" TEXT;

-- CreateTable
CREATE TABLE "quit_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quit_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quit_call_doctorProfileId_createdAt_idx" ON "quit_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "quit_call_patientUserId_createdAt_idx" ON "quit_call"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "quit_plan_startedByDoctorId_idx" ON "quit_plan"("startedByDoctorId");

