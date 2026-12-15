CREATE TABLE "doctor_review" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "doctor_review_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "doctor_review_appointmentId_key" ON "doctor_review"("appointmentId");
CREATE INDEX "doctor_review_doctorProfileId_createdAt_idx" ON "doctor_review"("doctorProfileId", "createdAt");
CREATE INDEX "doctor_review_patientUserId_idx" ON "doctor_review"("patientUserId");

ALTER TABLE "doctor_review" ADD CONSTRAINT "doctor_review_doctorProfileId_fkey"
  FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "doctor_review" ADD CONSTRAINT "doctor_review_patientUserId_fkey"
  FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "doctor_review" ADD CONSTRAINT "doctor_review_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "doctor_review" ADD CONSTRAINT "doctor_review_rating_check"
  CHECK ("rating" >= 1 AND "rating" <= 5);
