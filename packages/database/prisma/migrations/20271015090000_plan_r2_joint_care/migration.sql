-- CreateTable
CREATE TABLE "joint_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "joint_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "joint_call_doctorProfileId_createdAt_idx" ON "joint_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "joint_call_patientUserId_createdAt_idx" ON "joint_call"("patientUserId", "createdAt");
