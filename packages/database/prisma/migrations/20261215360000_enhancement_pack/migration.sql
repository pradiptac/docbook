-- D-053 enhancement pack: recurring seats, promotions, fees, OPD counters,
-- inventory/lab stubs, custom domains, DPDP, WhatsApp inbound, staff perms

ALTER TABLE "subscription"
  ADD COLUMN IF NOT EXISTS "providerSubscriptionId" TEXT,
  ADD COLUMN IF NOT EXISTS "seatQuantity" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "nextBillingAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "subscription_providerSubscriptionId_idx"
  ON "subscription"("providerSubscriptionId");

ALTER TABLE "clinic_membership"
  ADD COLUMN IF NOT EXISTS "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "doctor_profile"
  ADD COLUMN IF NOT EXISTS "isFeatured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "promotedUntil" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "promoteRank" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "noShowDepositPaise" INTEGER,
  ADD COLUMN IF NOT EXISTS "cancellationFeePaise" INTEGER;

CREATE INDEX IF NOT EXISTS "doctor_profile_isFeatured_promoteRank_idx"
  ON "doctor_profile"("isFeatured", "promoteRank");

ALTER TABLE "clinic"
  ADD COLUMN IF NOT EXISTS "customDomain" TEXT,
  ADD COLUMN IF NOT EXISTS "customDomainVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "additionalGstins" JSONB,
  ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'INR';

CREATE UNIQUE INDEX IF NOT EXISTS "clinic_customDomain_key" ON "clinic"("customDomain");

ALTER TABLE "appointment"
  ADD COLUMN IF NOT EXISTS "depositPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cancellationFeePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "opdCounterId" TEXT;

CREATE TABLE IF NOT EXISTS "opd_counter" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "branchId" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opd_counter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "opd_counter_clinicId_code_key" ON "opd_counter"("clinicId", "code");
CREATE INDEX IF NOT EXISTS "opd_counter_clinicId_active_idx" ON "opd_counter"("clinicId", "active");

DO $$ BEGIN
  ALTER TABLE "opd_counter" ADD CONSTRAINT "opd_counter_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "appointment" ADD CONSTRAINT "appointment_opdCounterId_fkey"
    FOREIGN KEY ("opdCounterId") REFERENCES "opd_counter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "appointment_opdCounterId_queueDate_idx"
  ON "appointment"("opdCounterId", "queueDate");

CREATE TABLE IF NOT EXISTS "inventory_item" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'unit',
    "quantityOnHand" INTEGER NOT NULL DEFAULT 0,
    "reorderLevel" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_item_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "inventory_item_clinicId_sku_key" ON "inventory_item"("clinicId", "sku");
CREATE INDEX IF NOT EXISTS "inventory_item_clinicId_idx" ON "inventory_item"("clinicId");

DO $$ BEGIN
  ALTER TABLE "inventory_item" ADD CONSTRAINT "inventory_item_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "lab_order" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "patientUserId" TEXT NOT NULL,
    "testsJson" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ORDERED',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lab_order_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "lab_order_clinicId_status_idx" ON "lab_order"("clinicId", "status");
CREATE INDEX IF NOT EXISTS "lab_order_patientUserId_idx" ON "lab_order"("patientUserId");
CREATE INDEX IF NOT EXISTS "lab_order_appointmentId_idx" ON "lab_order"("appointmentId");

DO $$ BEGIN
  ALTER TABLE "lab_order" ADD CONSTRAINT "lab_order_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "privacy_request" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "payload" JSONB,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "privacy_request_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "privacy_request_userId_status_idx" ON "privacy_request"("userId", "status");
CREATE INDEX IF NOT EXISTS "privacy_request_type_status_idx" ON "privacy_request"("type", "status");

CREATE TABLE IF NOT EXISTS "whatsapp_inbound_event" (
    "id" TEXT NOT NULL,
    "fromPhone" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "providerSid" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "holdId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_inbound_event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "whatsapp_inbound_event_fromPhone_createdAt_idx"
  ON "whatsapp_inbound_event"("fromPhone", "createdAt");
CREATE INDEX IF NOT EXISTS "whatsapp_inbound_event_status_idx"
  ON "whatsapp_inbound_event"("status");
