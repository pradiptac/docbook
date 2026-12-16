-- AlterTable
ALTER TABLE "doctor_review" ADD COLUMN     "hidden" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "flagged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "moderationNote" TEXT,
ADD COLUMN     "moderatedAt" TIMESTAMP(3),
ADD COLUMN     "moderatedById" TEXT;

-- CreateIndex
CREATE INDEX "doctor_review_flagged_hidden_idx" ON "doctor_review"("flagged", "hidden");

-- CreateTable
CREATE TABLE "appointment_waitlist" (
    "id" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "preferredDate" DATE NOT NULL,
    "practiceLocationId" TEXT,
    "associationId" TEXT,
    "clinicBranchId" TEXT,
    "startsAtPref" TIMESTAMP(3),
    "endsAtPref" TIMESTAMP(3),
    "notifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appointment_waitlist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointment_waitlist_doctorProfileId_preferredDate_notified_idx" ON "appointment_waitlist"("doctorProfileId", "preferredDate", "notifiedAt");

-- CreateIndex
CREATE INDEX "appointment_waitlist_patientUserId_idx" ON "appointment_waitlist"("patientUserId");

-- AddForeignKey
ALTER TABLE "appointment_waitlist" ADD CONSTRAINT "appointment_waitlist_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_waitlist" ADD CONSTRAINT "appointment_waitlist_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
