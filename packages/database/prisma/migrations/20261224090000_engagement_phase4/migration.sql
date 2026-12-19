-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "messageHours" TEXT,
ADD COLUMN     "messageWindowDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "messagesEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "notification_preference" ADD COLUMN     "announcements" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "outbound_message" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "channel" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "error" TEXT,
    "kind" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbound_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT,
    "doctorProfileId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "audience" TEXT NOT NULL,
    "branchId" TEXT,
    "months" INTEGER,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vaccine_dose" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subjectKey" TEXT NOT NULL,
    "vaccineKey" TEXT NOT NULL,
    "givenOn" DATE,
    "note" TEXT,
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vaccine_dose_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_shift" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "branchId" TEXT,
    "counterId" TEXT,
    "date" DATE NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinic_patient_link" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "primaryKey" TEXT NOT NULL,
    "aliasKey" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinic_patient_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_message" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "fromDoctor" BOOLEAN NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visit_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "outbound_message_createdAt_idx" ON "outbound_message"("createdAt");

-- CreateIndex
CREATE INDEX "outbound_message_userId_createdAt_idx" ON "outbound_message"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "announcement_clinicId_createdAt_idx" ON "announcement"("clinicId", "createdAt");

-- CreateIndex
CREATE INDEX "announcement_doctorProfileId_createdAt_idx" ON "announcement"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "vaccine_dose_userId_idx" ON "vaccine_dose"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "vaccine_dose_userId_subjectKey_vaccineKey_key" ON "vaccine_dose"("userId", "subjectKey", "vaccineKey");

-- CreateIndex
CREATE INDEX "staff_shift_clinicId_date_idx" ON "staff_shift"("clinicId", "date");

-- CreateIndex
CREATE INDEX "staff_shift_userId_date_idx" ON "staff_shift"("userId", "date");

-- CreateIndex
CREATE INDEX "clinic_patient_link_clinicId_primaryKey_idx" ON "clinic_patient_link"("clinicId", "primaryKey");

-- CreateIndex
CREATE UNIQUE INDEX "clinic_patient_link_clinicId_aliasKey_key" ON "clinic_patient_link"("clinicId", "aliasKey");

-- CreateIndex
CREATE INDEX "visit_message_appointmentId_createdAt_idx" ON "visit_message"("appointmentId", "createdAt");

-- AddForeignKey
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_shift" ADD CONSTRAINT "staff_shift_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_patient_link" ADD CONSTRAINT "clinic_patient_link_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_message" ADD CONSTRAINT "visit_message_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

