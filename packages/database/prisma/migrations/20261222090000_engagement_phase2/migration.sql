-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "feelingAnsweredAt" TIMESTAMP(3),
ADD COLUMN     "feelingCheckSentAt" TIMESTAMP(3),
ADD COLUMN     "feelingResponse" TEXT,
ADD COLUMN     "intakeNudgedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "lab_order" ADD COLUMN     "resultAt" TIMESTAMP(3),
ADD COLUMN     "resultRecordId" TEXT,
ADD COLUMN     "sampleAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "health_record" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'other',
    "title" TEXT NOT NULL,
    "recordDate" DATE NOT NULL,
    "objectKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'patient',
    "sourceClinicId" TEXT,
    "sharedWithDoctors" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vital_reading" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "type" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "value2" DOUBLE PRECISION,
    "context" TEXT,
    "note" TEXT,
    "takenAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vital_reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicine_reminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "prescriptionItemId" TEXT,
    "medicineName" TEXT NOT NULL,
    "dosage" TEXT,
    "instructions" TEXT,
    "times" TEXT[],
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastNotifiedSlot" TEXT,
    "refillNudgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "medicine_reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicine_dose_log" (
    "id" TEXT NOT NULL,
    "reminderId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "slot" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'taken',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medicine_dose_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pre_visit_intake" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "symptoms" TEXT,
    "sinceWhen" TEXT,
    "allergies" TEXT,
    "currentMedicines" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pre_visit_intake_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rx_template" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "itemsJson" JSONB NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rx_template_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_record_ownerUserId_recordDate_idx" ON "health_record"("ownerUserId", "recordDate");

-- CreateIndex
CREATE INDEX "vital_reading_ownerUserId_type_takenAt_idx" ON "vital_reading"("ownerUserId", "type", "takenAt");

-- CreateIndex
CREATE INDEX "medicine_reminder_userId_active_idx" ON "medicine_reminder"("userId", "active");

-- CreateIndex
CREATE INDEX "medicine_reminder_active_idx" ON "medicine_reminder"("active");

-- CreateIndex
CREATE UNIQUE INDEX "medicine_dose_log_reminderId_date_slot_key" ON "medicine_dose_log"("reminderId", "date", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "pre_visit_intake_appointmentId_key" ON "pre_visit_intake"("appointmentId");

-- CreateIndex
CREATE INDEX "rx_template_doctorProfileId_idx" ON "rx_template"("doctorProfileId");

-- AddForeignKey
ALTER TABLE "health_record" ADD CONSTRAINT "health_record_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vital_reading" ADD CONSTRAINT "vital_reading_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_reminder" ADD CONSTRAINT "medicine_reminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_dose_log" ADD CONSTRAINT "medicine_dose_log_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "medicine_reminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_visit_intake" ADD CONSTRAINT "pre_visit_intake_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rx_template" ADD CONSTRAINT "rx_template_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

