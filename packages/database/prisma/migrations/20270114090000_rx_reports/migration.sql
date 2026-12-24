-- AlterTable
ALTER TABLE "prescription" ADD COLUMN     "startedFrom" TEXT,
ADD COLUMN     "templateId" TEXT;

CREATE INDEX IF NOT EXISTS "prescription_signedAt_idx" ON "prescription"("signedAt");
