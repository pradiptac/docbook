

-- CreateTable
CREATE TABLE "doctor_referral" (
    "id" TEXT NOT NULL,
    "fromDoctorProfileId" TEXT NOT NULL,
    "toDoctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "urgency" TEXT NOT NULL DEFAULT 'routine',
    "shareSummary" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "replyNote" TEXT,
    "respondedAt" TIMESTAMP(3),
    "bookedAppointmentId" TEXT,
    "patientNudgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctor_referral_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "doctor_referral_toDoctorProfileId_status_idx" ON "doctor_referral"("toDoctorProfileId", "status");

-- CreateIndex
CREATE INDEX "doctor_referral_fromDoctorProfileId_createdAt_idx" ON "doctor_referral"("fromDoctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "doctor_referral_patientUserId_idx" ON "doctor_referral"("patientUserId");

-- CreateIndex
CREATE INDEX "doctor_referral_appointmentId_idx" ON "doctor_referral"("appointmentId");

-- AddForeignKey
ALTER TABLE "doctor_referral" ADD CONSTRAINT "doctor_referral_fromDoctorProfileId_fkey" FOREIGN KEY ("fromDoctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_referral" ADD CONSTRAINT "doctor_referral_toDoctorProfileId_fkey" FOREIGN KEY ("toDoctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
