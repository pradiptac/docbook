-- D-048 OAuth2 clients + access tokens
-- D-049 ABDM inbound callback ledger
-- D-050 GST e-invoice / IRN fields on invoice
-- D-051 Sandbox clinic flags + webhook catcher

CREATE TYPE "EinvoiceStatus" AS ENUM ('NOT_REQUESTED', 'PENDING', 'ISSUED', 'FAILED');

ALTER TABLE "clinic"
  ADD COLUMN "isSandbox" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sandboxExpiresAt" TIMESTAMP(3);

CREATE INDEX "clinic_isSandbox_sandboxExpiresAt_idx" ON "clinic"("isSandbox", "sandboxExpiresAt");

ALTER TABLE "invoice"
  ADD COLUMN "buyerGstin" TEXT,
  ADD COLUMN "einvoiceStatus" "EinvoiceStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
  ADD COLUMN "irn" TEXT,
  ADD COLUMN "ackNo" TEXT,
  ADD COLUMN "ackDate" TIMESTAMP(3),
  ADD COLUMN "signedQr" TEXT,
  ADD COLUMN "einvoiceError" TEXT;

CREATE INDEX "invoice_einvoiceStatus_idx" ON "invoice"("einvoiceStatus");

CREATE TABLE "abdm_callback_event" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RECEIVED',
    "processedAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "abdm_callback_event_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "abdm_callback_event_eventType_externalId_key" ON "abdm_callback_event"("eventType", "externalId");
CREATE INDEX "abdm_callback_event_status_createdAt_idx" ON "abdm_callback_event"("status", "createdAt");

CREATE TABLE "sandbox_catcher_event" (
    "id" TEXT NOT NULL,
    "tenantKey" TEXT,
    "method" TEXT NOT NULL,
    "headers" JSONB NOT NULL,
    "body" JSONB,
    "rawBody" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sandbox_catcher_event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "sandbox_catcher_event_tenantKey_createdAt_idx" ON "sandbox_catcher_event"("tenantKey", "createdAt");
CREATE INDEX "sandbox_catcher_event_createdAt_idx" ON "sandbox_catcher_event"("createdAt");

CREATE TABLE "oauth_client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientSecretHash" TEXT NOT NULL,
    "clientSecretPrefix" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "clinicId" TEXT,
    "doctorProfileId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "oauth_client_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "oauth_client_clientId_key" ON "oauth_client"("clientId");
CREATE INDEX "oauth_client_clinicId_revokedAt_idx" ON "oauth_client"("clinicId", "revokedAt");
CREATE INDEX "oauth_client_doctorProfileId_revokedAt_idx" ON "oauth_client"("doctorProfileId", "revokedAt");
CREATE INDEX "oauth_client_createdByUserId_idx" ON "oauth_client"("createdByUserId");

CREATE TABLE "oauth_access_token" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_access_token_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "oauth_access_token_tokenHash_key" ON "oauth_access_token"("tokenHash");
CREATE INDEX "oauth_access_token_clientId_expiresAt_idx" ON "oauth_access_token"("clientId", "expiresAt");

ALTER TABLE "oauth_client" ADD CONSTRAINT "oauth_client_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "oauth_client" ADD CONSTRAINT "oauth_client_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "oauth_client" ADD CONSTRAINT "oauth_client_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "oauth_access_token" ADD CONSTRAINT "oauth_access_token_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "oauth_client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
