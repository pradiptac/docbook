-- First-party analytics: public page views and funnel events.
CREATE TABLE "site_visit" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "path" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "sessionId" TEXT,
    "referrerHost" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "device" TEXT NOT NULL,
    "browser" TEXT,
    "os" TEXT,
    "city" TEXT,
    "locale" TEXT,
    "signedIn" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "site_visit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "site_visit_day_idx" ON "site_visit"("day");
CREATE INDEX "site_visit_path_day_idx" ON "site_visit"("path", "day");

CREATE TABLE "site_event" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "sessionId" TEXT,
    "props" JSONB,
    CONSTRAINT "site_event_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "site_event_name_day_idx" ON "site_event"("name", "day");
CREATE INDEX "site_event_day_idx" ON "site_event"("day");
