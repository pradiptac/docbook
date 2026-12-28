-- Medical tourism T3: requests to doctors, clinics and labs, their estimates, and links to real bookings.
-- New enums and new tables only; no existing table changes.

-- CreateEnum
CREATE TYPE "TourismProviderKind" AS ENUM ('DOCTOR', 'CLINIC', 'LAB');

-- CreateEnum
CREATE TYPE "TourismRequestStatus" AS ENUM ('AWAITING_APPROVAL', 'REFUSED', 'SENT', 'QUESTION', 'OPTION', 'CHOSEN', 'NOT_CHOSEN', 'DECLINED', 'WITHDRAWN', 'CLOSED');

-- CreateTable
CREATE TABLE "tourism_provider_request" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" "TourismProviderKind" NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "status" "TourismRequestStatus" NOT NULL DEFAULT 'AWAITING_APPROVAL',
    "createdByUserId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "treatment" TEXT,
    "message" TEXT,
    "travelFrom" DATE,
    "travelTo" DATE,
    "preferredLanguage" TEXT,
    "recordsWanted" BOOLEAN NOT NULL DEFAULT false,
    "approvedAt" TIMESTAMP(3),
    "approvedTextVersion" TEXT,
    "approvedLanguage" TEXT,
    "visibleUntil" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_provider_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_provider_question" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "askedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "tourism_provider_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_provider_option" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "minPaise" INTEGER NOT NULL,
    "maxPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "included" TEXT,
    "notIncluded" TEXT,
    "earliestDate" DATE NOT NULL,
    "stayDays" INTEGER,
    "validUntil" DATE NOT NULL,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "tourism_provider_option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_booking_link" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "requestId" TEXT,
    "appointmentId" TEXT,
    "labBookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourism_booking_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tourism_provider_request_reference_key" ON "tourism_provider_request"("reference");

-- CreateIndex
CREATE INDEX "tourism_provider_request_caseId_createdAt_idx" ON "tourism_provider_request"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_provider_request_doctorProfileId_status_idx" ON "tourism_provider_request"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "tourism_provider_request_clinicId_status_idx" ON "tourism_provider_request"("clinicId", "status");

-- CreateIndex
CREATE INDEX "tourism_provider_request_createdByUserId_idx" ON "tourism_provider_request"("createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_provider_request_caseId_idempotencyKey_key" ON "tourism_provider_request"("caseId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "tourism_provider_question_requestId_askedAt_idx" ON "tourism_provider_question"("requestId", "askedAt");

-- CreateIndex
CREATE INDEX "tourism_provider_option_requestId_endedAt_idx" ON "tourism_provider_option"("requestId", "endedAt");

-- CreateIndex
CREATE INDEX "tourism_provider_option_createdByUserId_idx" ON "tourism_provider_option"("createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_booking_link_appointmentId_key" ON "tourism_booking_link"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_booking_link_labBookingId_key" ON "tourism_booking_link"("labBookingId");

-- CreateIndex
CREATE INDEX "tourism_booking_link_caseId_createdAt_idx" ON "tourism_booking_link"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_booking_link_requestId_idx" ON "tourism_booking_link"("requestId");

-- AddForeignKey
ALTER TABLE "tourism_provider_request" ADD CONSTRAINT "tourism_provider_request_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_request" ADD CONSTRAINT "tourism_provider_request_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_request" ADD CONSTRAINT "tourism_provider_request_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_request" ADD CONSTRAINT "tourism_provider_request_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_question" ADD CONSTRAINT "tourism_provider_question_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "tourism_provider_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_option" ADD CONSTRAINT "tourism_provider_option_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "tourism_provider_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_provider_option" ADD CONSTRAINT "tourism_provider_option_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_booking_link" ADD CONSTRAINT "tourism_booking_link_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_booking_link" ADD CONSTRAINT "tourism_booking_link_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "tourism_provider_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_booking_link" ADD CONSTRAINT "tourism_booking_link_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_booking_link" ADD CONSTRAINT "tourism_booking_link_labBookingId_fkey" FOREIGN KEY ("labBookingId") REFERENCES "lab_booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A request goes to exactly one doctor or one clinic (labs are clinics).
ALTER TABLE "tourism_provider_request" ADD CONSTRAINT "tourism_provider_request_provider_check" CHECK (
    ("kind" = 'DOCTOR' AND "doctorProfileId" IS NOT NULL AND "clinicId" IS NULL)
    OR ("kind" <> 'DOCTOR' AND "doctorProfileId" IS NULL AND "clinicId" IS NOT NULL)
);

-- Whole paise, lowest first.
ALTER TABLE "tourism_provider_option" ADD CONSTRAINT "tourism_provider_option_price_check" CHECK ("minPaise" > 0 AND "minPaise" <= "maxPaise");

-- A link is to exactly one booking.
ALTER TABLE "tourism_booking_link" ADD CONSTRAINT "tourism_booking_link_booking_xor_check" CHECK (
    ("appointmentId" IS NOT NULL AND "labBookingId" IS NULL)
    OR ("appointmentId" IS NULL AND "labBookingId" IS NOT NULL)
);
