-- CreateTable
CREATE TABLE "caregiver_link" (
    "id" TEXT NOT NULL,
    "caregiverUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "doseAlerts" BOOLEAN NOT NULL DEFAULT true,
    "lastDoseAlertDate" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "caregiver_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_question" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "fromAppointmentId" TEXT,
    "text" TEXT NOT NULL,
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visit_question_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "caregiver_link_patientUserId_status_idx" ON "caregiver_link"("patientUserId", "status");

-- CreateIndex
CREATE INDEX "caregiver_link_status_idx" ON "caregiver_link"("status");

-- CreateIndex
CREATE UNIQUE INDEX "caregiver_link_caregiverUserId_patientUserId_key" ON "caregiver_link"("caregiverUserId", "patientUserId");

-- CreateIndex
CREATE INDEX "visit_question_userId_doctorProfileId_doneAt_idx" ON "visit_question"("userId", "doctorProfileId", "doneAt");

-- CreateIndex
CREATE INDEX "visit_question_doctorProfileId_doneAt_idx" ON "visit_question"("doctorProfileId", "doneAt");

