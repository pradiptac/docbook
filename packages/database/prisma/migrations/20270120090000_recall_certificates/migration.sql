
-- CreateTable
CREATE TABLE "medical_certificate" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "certNumber" TEXT NOT NULL,
    "verifyCode" TEXT NOT NULL,
    "restFrom" DATE,
    "restTo" DATE,
    "fitFrom" DATE,
    "diagnosis" TEXT,
    "remarks" TEXT,
    "snapshotJson" JSONB NOT NULL,
    "issuedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "medical_certificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recall_reminder" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "sentByUserId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recall_reminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medical_certificate_certNumber_key" ON "medical_certificate"("certNumber");

-- CreateIndex
CREATE UNIQUE INDEX "medical_certificate_verifyCode_key" ON "medical_certificate"("verifyCode");

-- CreateIndex
CREATE INDEX "medical_certificate_appointmentId_idx" ON "medical_certificate"("appointmentId");

-- CreateIndex
CREATE INDEX "medical_certificate_doctorProfileId_createdAt_idx" ON "medical_certificate"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "medical_certificate_patientUserId_createdAt_idx" ON "medical_certificate"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "recall_reminder_appointmentId_reason_sentAt_idx" ON "recall_reminder"("appointmentId", "reason", "sentAt");

-- CreateIndex
CREATE INDEX "recall_reminder_doctorProfileId_sentAt_idx" ON "recall_reminder"("doctorProfileId", "sentAt");

-- AddForeignKey
ALTER TABLE "medical_certificate" ADD CONSTRAINT "medical_certificate_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recall_reminder" ADD CONSTRAINT "recall_reminder_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE SEQUENCE IF NOT EXISTS "medical_certificate_seq";
