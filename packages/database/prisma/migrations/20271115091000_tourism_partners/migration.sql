-- Medical tourism T4: travel partners, requests to them with quotes, and the trip plan.
-- New enums and new tables only; no existing table changes.

-- CreateEnum
CREATE TYPE "TourismPartnerType" AS ENUM ('TRAVEL_AGENT', 'HOTEL', 'TRANSPORT', 'LOCAL_HELPER', 'INTERPRETER');

-- CreateEnum
CREATE TYPE "TourismPartnerStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REFUSED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "TourismPartnerRequestStatus" AS ENUM ('AWAITING_APPROVAL', 'REFUSED', 'SENT', 'QUESTION', 'QUOTE', 'CHOSEN', 'NOT_CHOSEN', 'DECLINED', 'WITHDRAWN', 'CLOSED');

-- CreateEnum
CREATE TYPE "TourismPartnerProgress" AS ENUM ('CONFIRMED', 'IN_PROGRESS', 'DONE', 'CANNOT');

-- CreateEnum
CREATE TYPE "TourismItineraryType" AS ENUM ('TRAVEL', 'STAY', 'TRANSPORT', 'APPOINTMENT', 'HELPER', 'OTHER');

-- CreateEnum
CREATE TYPE "TourismItineraryStatus" AS ENUM ('PLANNED', 'CONFIRMED', 'DONE', 'CANCELLED');

-- CreateTable
CREATE TABLE "tourism_partner" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "type" "TourismPartnerType" NOT NULL,
    "status" "TourismPartnerStatus" NOT NULL DEFAULT 'DRAFT',
    "businessName" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "cities" TEXT[],
    "languages" TEXT[],
    "about" TEXT,
    "registration" TEXT,
    "submittedAt" TIMESTAMP(3),
    "submissions" INTEGER NOT NULL DEFAULT 0,
    "decidedAt" TIMESTAMP(3),
    "decidedByUserId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_partner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_partner_document" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "objectKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourism_partner_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_partner_request" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "service" "TourismPartnerType" NOT NULL,
    "status" "TourismPartnerRequestStatus" NOT NULL DEFAULT 'AWAITING_APPROVAL',
    "createdByUserId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "city" TEXT,
    "dateFrom" DATE,
    "dateTo" DATE,
    "travellers" INTEGER,
    "language" TEXT,
    "message" TEXT,
    "accessibilityNeeds" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedTextVersion" TEXT,
    "approvedLanguage" TEXT,
    "visibleUntil" TIMESTAMP(3),
    "decidedAt" TIMESTAMP(3),
    "sharedPhone" TEXT,
    "phoneSharedAt" TIMESTAMP(3),
    "phoneTextVersion" TEXT,
    "phoneTextLanguage" TEXT,
    "progress" "TourismPartnerProgress",
    "progressAt" TIMESTAMP(3),
    "bookingReference" TEXT,
    "cannotReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_partner_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_partner_question" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "askedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "tourism_partner_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_partner_quote" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "totalPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "dateFrom" DATE NOT NULL,
    "dateTo" DATE NOT NULL,
    "included" TEXT,
    "notIncluded" TEXT,
    "cancellation" TEXT,
    "validUntil" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "tourism_partner_quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_itinerary_item" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "type" "TourismItineraryType" NOT NULL,
    "status" "TourismItineraryStatus" NOT NULL DEFAULT 'PLANNED',
    "title" TEXT NOT NULL,
    "place" TEXT,
    "note" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "startZone" TEXT NOT NULL,
    "endsAt" TIMESTAMP(3),
    "endZone" TEXT,
    "partnerRequestId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "idempotencyKey" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tourism_itinerary_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tourism_partner_ownerUserId_key" ON "tourism_partner"("ownerUserId");

-- CreateIndex
CREATE INDEX "tourism_partner_status_submittedAt_idx" ON "tourism_partner"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "tourism_partner_type_status_idx" ON "tourism_partner"("type", "status");

-- CreateIndex
CREATE INDEX "tourism_partner_decidedByUserId_idx" ON "tourism_partner"("decidedByUserId");

-- CreateIndex
CREATE INDEX "tourism_partner_document_partnerId_createdAt_idx" ON "tourism_partner_document"("partnerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_partner_request_reference_key" ON "tourism_partner_request"("reference");

-- CreateIndex
CREATE INDEX "tourism_partner_request_caseId_createdAt_idx" ON "tourism_partner_request"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_partner_request_partnerId_status_idx" ON "tourism_partner_request"("partnerId", "status");

-- CreateIndex
CREATE INDEX "tourism_partner_request_createdByUserId_idx" ON "tourism_partner_request"("createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_partner_request_caseId_idempotencyKey_key" ON "tourism_partner_request"("caseId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "tourism_partner_question_requestId_askedAt_idx" ON "tourism_partner_question"("requestId", "askedAt");

-- CreateIndex
CREATE INDEX "tourism_partner_quote_requestId_endedAt_idx" ON "tourism_partner_quote"("requestId", "endedAt");

-- CreateIndex
CREATE INDEX "tourism_itinerary_item_caseId_startsAt_idx" ON "tourism_itinerary_item"("caseId", "startsAt");

-- CreateIndex
CREATE INDEX "tourism_itinerary_item_partnerRequestId_idx" ON "tourism_itinerary_item"("partnerRequestId");

-- CreateIndex
CREATE INDEX "tourism_itinerary_item_createdByUserId_idx" ON "tourism_itinerary_item"("createdByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_itinerary_item_caseId_idempotencyKey_key" ON "tourism_itinerary_item"("caseId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "tourism_partner" ADD CONSTRAINT "tourism_partner_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner" ADD CONSTRAINT "tourism_partner_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_document" ADD CONSTRAINT "tourism_partner_document_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "tourism_partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_request" ADD CONSTRAINT "tourism_partner_request_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_request" ADD CONSTRAINT "tourism_partner_request_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "tourism_partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_request" ADD CONSTRAINT "tourism_partner_request_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_question" ADD CONSTRAINT "tourism_partner_question_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "tourism_partner_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_partner_quote" ADD CONSTRAINT "tourism_partner_quote_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "tourism_partner_request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_itinerary_item" ADD CONSTRAINT "tourism_itinerary_item_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_itinerary_item" ADD CONSTRAINT "tourism_itinerary_item_partnerRequestId_fkey" FOREIGN KEY ("partnerRequestId") REFERENCES "tourism_partner_request"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_itinerary_item" ADD CONSTRAINT "tourism_itinerary_item_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Whole paise, and the last day not before the first.
ALTER TABLE "tourism_partner_quote" ADD CONSTRAINT "tourism_partner_quote_price_check" CHECK ("totalPaise" > 0);
ALTER TABLE "tourism_partner_quote" ADD CONSTRAINT "tourism_partner_quote_dates_check" CHECK ("dateTo" >= "dateFrom");

-- An end has a zone, and is not before the start.
ALTER TABLE "tourism_itinerary_item" ADD CONSTRAINT "tourism_itinerary_item_end_check" CHECK (
    ("endsAt" IS NULL AND "endZone" IS NULL)
    OR ("endsAt" IS NOT NULL AND "endZone" IS NOT NULL AND "endsAt" >= "startsAt")
);
