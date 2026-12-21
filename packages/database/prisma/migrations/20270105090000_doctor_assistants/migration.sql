-- AlterEnum
ALTER TYPE "UserRoleName" ADD VALUE 'DOCTOR_ASSISTANT';

-- CreateTable
CREATE TABLE "doctor_assistant" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctor_assistant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_assistant_invitation" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ClinicInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "inviteTokenHash" TEXT NOT NULL,
    "invitedByUserId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctor_assistant_invitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "doctor_assistant_userId_idx" ON "doctor_assistant"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "doctor_assistant_doctorProfileId_userId_key" ON "doctor_assistant"("doctorProfileId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "doctor_assistant_invitation_inviteTokenHash_key" ON "doctor_assistant_invitation"("inviteTokenHash");

-- CreateIndex
CREATE INDEX "doctor_assistant_invitation_doctorProfileId_status_idx" ON "doctor_assistant_invitation"("doctorProfileId", "status");

-- CreateIndex
CREATE INDEX "doctor_assistant_invitation_email_status_idx" ON "doctor_assistant_invitation"("email", "status");

-- AddForeignKey
ALTER TABLE "doctor_assistant" ADD CONSTRAINT "doctor_assistant_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_assistant" ADD CONSTRAINT "doctor_assistant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_assistant_invitation" ADD CONSTRAINT "doctor_assistant_invitation_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
