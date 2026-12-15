-- India DLT metadata on notification templates (SMS registration workflow)
CREATE TYPE "DltRegistrationStatus" AS ENUM (
  'NOT_REQUIRED',
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED'
);

ALTER TABLE "notification_template"
  ADD COLUMN "dltHeader" TEXT,
  ADD COLUMN "dltTemplateId" TEXT,
  ADD COLUMN "dltStatus" "DltRegistrationStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
  ADD COLUMN "dltSubmittedAt" TIMESTAMP(3),
  ADD COLUMN "dltApprovedAt" TIMESTAMP(3),
  ADD COLUMN "dltRejectionReason" TEXT;

CREATE INDEX "notification_template_dltStatus_idx"
  ON "notification_template"("dltStatus");
