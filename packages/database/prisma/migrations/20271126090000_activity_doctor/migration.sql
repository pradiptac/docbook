-- Health tracker, phase 3: sharing the weekly summary with a doctor, and the doctor's target.
CREATE TABLE "activity_doctor" (
    "userId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "sharedAt" TIMESTAMP(3),
    "targetSteps" INTEGER,
    "targetActive" INTEGER,
    "targetNote" TEXT,
    "targetSetAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_doctor_pkey" PRIMARY KEY ("userId","doctorProfileId")
);

CREATE INDEX "activity_doctor_doctorProfileId_idx" ON "activity_doctor"("doctorProfileId");

ALTER TABLE "activity_doctor" ADD CONSTRAINT "activity_doctor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activity_doctor" ADD CONSTRAINT "activity_doctor_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
