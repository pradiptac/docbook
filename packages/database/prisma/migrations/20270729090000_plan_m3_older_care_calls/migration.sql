-- CreateTable
CREATE TABLE "older_care_call" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "byUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "older_care_call_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "older_care_call_doctorProfileId_createdAt_idx" ON "older_care_call"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "older_care_call_patientUserId_createdAt_idx" ON "older_care_call"("patientUserId", "createdAt");
