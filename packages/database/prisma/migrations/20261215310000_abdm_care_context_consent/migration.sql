-- CreateEnum
CREATE TYPE "AbdmCareContextStatus" AS ENUM ('PENDING', 'LINKED', 'FAILED', 'REVOKED');

-- CreateEnum
CREATE TYPE "AbdmConsentStatus" AS ENUM ('REQUESTED', 'GRANTED', 'DENIED', 'REVOKED', 'EXPIRED');

-- CreateTable
CREATE TABLE "abdm_care_context" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "clinicId" TEXT,
    "referenceNumber" TEXT NOT NULL,
    "display" TEXT NOT NULL,
    "status" "AbdmCareContextStatus" NOT NULL DEFAULT 'PENDING',
    "linkedAt" TIMESTAMP(3),
    "externalRef" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "abdm_care_context_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abdm_consent" (
    "id" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" "AbdmConsentStatus" NOT NULL DEFAULT 'REQUESTED',
    "scope" JSONB NOT NULL,
    "requesterName" TEXT,
    "requesterType" TEXT,
    "grantedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "externalConsentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "abdm_consent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "abdm_care_context_appointmentId_key" ON "abdm_care_context"("appointmentId");

-- CreateIndex
CREATE INDEX "abdm_care_context_patientUserId_createdAt_idx" ON "abdm_care_context"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "abdm_care_context_status_idx" ON "abdm_care_context"("status");

-- CreateIndex
CREATE INDEX "abdm_consent_patientUserId_status_idx" ON "abdm_consent"("patientUserId", "status");

-- AddForeignKey
ALTER TABLE "abdm_care_context" ADD CONSTRAINT "abdm_care_context_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abdm_care_context" ADD CONSTRAINT "abdm_care_context_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abdm_care_context" ADD CONSTRAINT "abdm_care_context_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abdm_care_context" ADD CONSTRAINT "abdm_care_context_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abdm_consent" ADD CONSTRAINT "abdm_consent_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
