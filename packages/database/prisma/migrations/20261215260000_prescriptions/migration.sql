-- Lightweight post-visit prescriptions (not a full EMR)
CREATE TABLE "prescription" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "prescription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prescription_appointmentId_key" ON "prescription"("appointmentId");
CREATE INDEX "prescription_patientUserId_createdAt_idx" ON "prescription"("patientUserId", "createdAt");
CREATE INDEX "prescription_doctorProfileId_createdAt_idx" ON "prescription"("doctorProfileId", "createdAt");

CREATE TABLE "prescription_item" (
    "id" TEXT NOT NULL,
    "prescriptionId" TEXT NOT NULL,
    "medicineName" TEXT NOT NULL,
    "dosage" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "duration" TEXT NOT NULL,
    "instructions" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "prescription_item_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prescription_item_prescriptionId_idx" ON "prescription_item"("prescriptionId");

ALTER TABLE "prescription" ADD CONSTRAINT "prescription_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_doctorProfileId_fkey"
  FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_patientUserId_fkey"
  FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescription_item" ADD CONSTRAINT "prescription_item_prescriptionId_fkey"
  FOREIGN KEY ("prescriptionId") REFERENCES "prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
