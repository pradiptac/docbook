-- Plan D4: day-3 check-in note, thank-you notes.

-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "feelingNote" TEXT,
ADD COLUMN     "feelingSeenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "showThankYous" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "thank_you_note" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "publicOk" BOOLEAN NOT NULL DEFAULT true,
    "showName" BOOLEAN NOT NULL DEFAULT true,
    "hiddenAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thank_you_note_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "thank_you_note_appointmentId_key" ON "thank_you_note"("appointmentId");

-- CreateIndex
CREATE INDEX "thank_you_note_doctorProfileId_createdAt_idx" ON "thank_you_note"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "thank_you_note_patientUserId_idx" ON "thank_you_note"("patientUserId");
