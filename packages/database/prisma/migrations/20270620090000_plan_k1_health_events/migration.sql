-- CreateTable
CREATE TABLE "health_event" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "hostKind" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "clinicBranchId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "topic" TEXT NOT NULL DEFAULT 'general',
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "audience" TEXT,
    "language" TEXT,
    "venue" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "citySlug" TEXT NOT NULL,
    "mapUrl" TEXT,
    "sessions" JSONB NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "seats" INTEGER NOT NULL,
    "feeInr" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_event_signup" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "who" TEXT NOT NULL,
    "attendeeName" TEXT NOT NULL,
    "phone" TEXT,
    "status" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_event_signup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_event_slug_key" ON "health_event"("slug");

-- CreateIndex
CREATE INDEX "health_event_status_startsAt_idx" ON "health_event"("status", "startsAt");

-- CreateIndex
CREATE INDEX "health_event_citySlug_startsAt_idx" ON "health_event"("citySlug", "startsAt");

-- CreateIndex
CREATE INDEX "health_event_doctorProfileId_startsAt_idx" ON "health_event"("doctorProfileId", "startsAt");

-- CreateIndex
CREATE INDEX "health_event_clinicId_startsAt_idx" ON "health_event"("clinicId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "health_event_signup_code_key" ON "health_event_signup"("code");

-- CreateIndex
CREATE INDEX "health_event_signup_eventId_status_createdAt_idx" ON "health_event_signup"("eventId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "health_event_signup_userId_idx" ON "health_event_signup"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "health_event_signup_eventId_userId_who_key" ON "health_event_signup"("eventId", "userId", "who");

-- AddForeignKey
ALTER TABLE "health_event_signup" ADD CONSTRAINT "health_event_signup_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "health_event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_event_signup" ADD CONSTRAINT "health_event_signup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
