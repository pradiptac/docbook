-- Medical tourism T0: hidden foundations (setting tourism.enabled, off by default).
-- New enums and new tables only; no existing table changes.

-- CreateEnum
CREATE TYPE "TourismCaseStatus" AS ENUM ('SUBMITTED', 'TRIAGE', 'PROVIDER_MATCHING', 'OPTIONS_READY', 'CONFIRMED', 'IN_PROGRESS', 'CLOSED', 'PAUSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TourismMemberRole" AS ENUM ('CAREGIVER', 'COMPANION');

-- CreateEnum
CREATE TYPE "TourismMemberState" AS ENUM ('INVITED', 'ACCEPTED', 'DECLINED', 'REMOVED');

-- CreateEnum
CREATE TYPE "TourismEventVisibility" AS ENUM ('PATIENT', 'STAFF');

-- CreateTable
CREATE TABLE "tourism_case" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "coordinatorUserId" TEXT,
    "status" "TourismCaseStatus" NOT NULL DEFAULT 'SUBMITTED',
    "pausedFromStatus" "TourismCaseStatus",
    "treatmentInterest" TEXT,
    "destinationCity" TEXT,
    "destinationCountry" TEXT NOT NULL DEFAULT 'IN',
    "travelFrom" DATE,
    "travelTo" DATE,
    "partySize" INTEGER NOT NULL DEFAULT 1,
    "preferredLanguage" TEXT,
    "homeCountry" TEXT,
    "accessibilityNeeds" TEXT,
    "summary" TEXT,
    "closureReason" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_case_member" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "TourismMemberRole" NOT NULL,
    "state" "TourismMemberState" NOT NULL DEFAULT 'INVITED',
    "invitedByUserId" TEXT,
    "seesDocuments" BOOLEAN NOT NULL DEFAULT false,
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_case_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_consent_grant" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "recipientDoctorProfileId" TEXT,
    "recipientClinicId" TEXT,
    "purpose" TEXT NOT NULL,
    "textVersion" TEXT NOT NULL,
    "textLanguage" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedByUserId" TEXT,

    CONSTRAINT "tourism_consent_grant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_consent_record" (
    "id" TEXT NOT NULL,
    "grantId" TEXT NOT NULL,
    "healthRecordId" TEXT NOT NULL,

    CONSTRAINT "tourism_consent_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_case_event" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "type" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "visibility" "TourismEventVisibility" NOT NULL DEFAULT 'STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourism_case_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tourism_case_reference_key" ON "tourism_case"("reference");

-- CreateIndex
CREATE INDEX "tourism_case_patientUserId_createdAt_idx" ON "tourism_case"("patientUserId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_case_coordinatorUserId_status_idx" ON "tourism_case"("coordinatorUserId", "status");

-- CreateIndex
CREATE INDEX "tourism_case_status_createdAt_idx" ON "tourism_case"("status", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_case_member_userId_state_idx" ON "tourism_case_member"("userId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_case_member_caseId_userId_key" ON "tourism_case_member"("caseId", "userId");

-- CreateIndex
CREATE INDEX "tourism_consent_grant_caseId_idx" ON "tourism_consent_grant"("caseId");

-- CreateIndex
CREATE INDEX "tourism_consent_grant_patientUserId_revokedAt_idx" ON "tourism_consent_grant"("patientUserId", "revokedAt");

-- CreateIndex
CREATE INDEX "tourism_consent_grant_recipientDoctorProfileId_idx" ON "tourism_consent_grant"("recipientDoctorProfileId");

-- CreateIndex
CREATE INDEX "tourism_consent_grant_recipientClinicId_idx" ON "tourism_consent_grant"("recipientClinicId");

-- CreateIndex
CREATE INDEX "tourism_consent_record_healthRecordId_idx" ON "tourism_consent_record"("healthRecordId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_consent_record_grantId_healthRecordId_key" ON "tourism_consent_record"("grantId", "healthRecordId");

-- CreateIndex
CREATE INDEX "tourism_case_event_caseId_createdAt_idx" ON "tourism_case_event"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_case_event_actorUserId_idx" ON "tourism_case_event"("actorUserId");

-- AddForeignKey
ALTER TABLE "tourism_case" ADD CONSTRAINT "tourism_case_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case" ADD CONSTRAINT "tourism_case_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case" ADD CONSTRAINT "tourism_case_coordinatorUserId_fkey" FOREIGN KEY ("coordinatorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_member" ADD CONSTRAINT "tourism_case_member_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_member" ADD CONSTRAINT "tourism_case_member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_member" ADD CONSTRAINT "tourism_case_member_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_recipientDoctorProfileId_fkey" FOREIGN KEY ("recipientDoctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_recipientClinicId_fkey" FOREIGN KEY ("recipientClinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_record" ADD CONSTRAINT "tourism_consent_record_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "tourism_consent_grant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_consent_record" ADD CONSTRAINT "tourism_consent_record_healthRecordId_fkey" FOREIGN KEY ("healthRecordId") REFERENCES "health_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_event" ADD CONSTRAINT "tourism_case_event_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_event" ADD CONSTRAINT "tourism_case_event_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A consent grant has exactly one recipient: a doctor or a clinic (as in "api_key_owner_xor_check").
ALTER TABLE "tourism_consent_grant" ADD CONSTRAINT "tourism_consent_grant_recipient_xor_check" CHECK (
    ("recipientDoctorProfileId" IS NOT NULL AND "recipientClinicId" IS NULL)
    OR ("recipientDoctorProfileId" IS NULL AND "recipientClinicId" IS NOT NULL)
);
