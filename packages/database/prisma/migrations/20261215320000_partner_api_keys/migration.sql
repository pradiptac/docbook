-- Partner API keys (D-043): hashed secrets, clinic XOR doctor binding

CREATE TABLE "api_key" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "api_key_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "api_key_owner_xor_check" CHECK (
      ("doctorProfileId" IS NOT NULL AND "clinicId" IS NULL)
      OR ("doctorProfileId" IS NULL AND "clinicId" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "api_key_keyHash_key" ON "api_key"("keyHash");
CREATE INDEX "api_key_keyPrefix_idx" ON "api_key"("keyPrefix");
CREATE INDEX "api_key_clinicId_revokedAt_idx" ON "api_key"("clinicId", "revokedAt");
CREATE INDEX "api_key_doctorProfileId_revokedAt_idx" ON "api_key"("doctorProfileId", "revokedAt");
CREATE INDEX "api_key_createdByUserId_idx" ON "api_key"("createdByUserId");

ALTER TABLE "api_key" ADD CONSTRAINT "api_key_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_key" ADD CONSTRAINT "api_key_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_key" ADD CONSTRAINT "api_key_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
