-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('OPEN', 'BOOKED', 'DISMISSED');

-- AlterTable
ALTER TABLE "clinic_review" ADD COLUMN     "repliedAt" TIMESTAMP(3),
ADD COLUMN     "replyText" TEXT;

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "runningLateMin" INTEGER,
ADD COLUMN     "runningLateUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "doctor_review" ADD COLUMN     "repliedAt" TIMESTAMP(3),
ADD COLUMN     "replyText" TEXT;

-- CreateTable
CREATE TABLE "in_app_notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'system',
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "in_app_notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preference" (
    "userId" TEXT NOT NULL,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "sms" BOOLEAN NOT NULL DEFAULT true,
    "push" BOOLEAN NOT NULL DEFAULT true,
    "whatsapp" BOOLEAN NOT NULL DEFAULT false,
    "quietStartMin" INTEGER,
    "quietEndMin" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "saved_doctor" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_doctor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_up" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT,
    "dueDate" DATE NOT NULL,
    "note" TEXT,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'OPEN',
    "remindedAt" TIMESTAMP(3),
    "bookedAppointmentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "follow_up_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "in_app_notification_userId_createdAt_idx" ON "in_app_notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "in_app_notification_userId_readAt_idx" ON "in_app_notification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "saved_doctor_doctorProfileId_idx" ON "saved_doctor"("doctorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "saved_doctor_userId_doctorProfileId_key" ON "saved_doctor"("userId", "doctorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "follow_up_appointmentId_key" ON "follow_up"("appointmentId");

-- CreateIndex
CREATE INDEX "follow_up_patientUserId_status_idx" ON "follow_up"("patientUserId", "status");

-- CreateIndex
CREATE INDEX "follow_up_doctorProfileId_dueDate_idx" ON "follow_up"("doctorProfileId", "dueDate");

-- CreateIndex
CREATE INDEX "follow_up_status_dueDate_idx" ON "follow_up"("status", "dueDate");

-- AddForeignKey
ALTER TABLE "in_app_notification" ADD CONSTRAINT "in_app_notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preference" ADD CONSTRAINT "notification_preference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_doctor" ADD CONSTRAINT "saved_doctor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_doctor" ADD CONSTRAINT "saved_doctor_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up" ADD CONSTRAINT "follow_up_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up" ADD CONSTRAINT "follow_up_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
