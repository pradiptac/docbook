-- Commercial pack D-052: staff invites, OTP, visit notes, branding, SSO fields, fees, reminders

ALTER TABLE "clinic"
  ADD COLUMN "brandPrimaryColor" TEXT,
  ADD COLUMN "brandAccentColor" TEXT,
  ADD COLUMN "ssoIssuerUrl" TEXT,
  ADD COLUMN "ssoClientId" TEXT,
  ADD COLUMN "ssoClientSecretEnc" TEXT;

CREATE TYPE "ClinicInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');

CREATE TABLE "clinic_invitation" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "ClinicMembershipRole" NOT NULL DEFAULT 'STAFF',
    "status" "ClinicInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "inviteTokenHash" TEXT NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinic_invitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "clinic_invitation_inviteTokenHash_key" ON "clinic_invitation"("inviteTokenHash");
CREATE INDEX "clinic_invitation_clinicId_status_idx" ON "clinic_invitation"("clinicId", "status");
CREATE INDEX "clinic_invitation_email_status_idx" ON "clinic_invitation"("email", "status");
ALTER TABLE "clinic_invitation" ADD CONSTRAINT "clinic_invitation_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "phone_otp_challenge" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'login',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phone_otp_challenge_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "phone_otp_challenge_phone_purpose_expiresAt_idx" ON "phone_otp_challenge"("phone", "purpose", "expiresAt");

CREATE TABLE "visit_note" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "chiefComplaint" TEXT,
    "examination" TEXT,
    "assessment" TEXT,
    "plan" TEXT,
    "vitalsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visit_note_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "visit_note_appointmentId_key" ON "visit_note"("appointmentId");
CREATE INDEX "visit_note_authorUserId_idx" ON "visit_note"("authorUserId");
ALTER TABLE "visit_note" ADD CONSTRAINT "visit_note_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "appointment"
  ADD COLUMN "platformFeePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "reminder24hSentAt" TIMESTAMP(3),
  ADD COLUMN "reminder2hSentAt" TIMESTAMP(3);

ALTER TABLE "payment"
  ADD COLUMN "platformFeePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "providerSubscriptionId" TEXT;
