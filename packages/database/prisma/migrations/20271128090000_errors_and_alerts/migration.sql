-- Errors page and site alerts (Plan S Phase 2). Only adds tables.
CREATE TABLE "app_error" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "stack" TEXT,
    "digest" TEXT,
    "version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "count" INTEGER NOT NULL DEFAULT 0,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_error_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "app_error_fingerprint_key" ON "app_error"("fingerprint");
CREATE INDEX "app_error_status_lastAt_idx" ON "app_error"("status", "lastAt");

CREATE TABLE "app_error_slot" (
    "errorId" TEXT NOT NULL,
    "slot" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "app_error_slot_pkey" PRIMARY KEY ("errorId","slot")
);
CREATE INDEX "app_error_slot_slot_idx" ON "app_error_slot"("slot");
ALTER TABLE "app_error_slot" ADD CONSTRAINT "app_error_slot_errorId_fkey" FOREIGN KEY ("errorId") REFERENCES "app_error"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "heartbeat" (
    "name" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "heartbeat_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "site_alert" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "openKey" TEXT,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "site_alert_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "site_alert_openKey_key" ON "site_alert"("openKey");
CREATE INDEX "site_alert_kind_openedAt_idx" ON "site_alert"("kind", "openedAt");
