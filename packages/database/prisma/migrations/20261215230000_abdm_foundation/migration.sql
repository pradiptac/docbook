-- ABDM foundation: ABHA fields on patient; optional facility ids for future HIP
ALTER TABLE "patient_profile"
  ADD COLUMN "abhaNumber" TEXT,
  ADD COLUMN "abhaAddress" TEXT,
  ADD COLUMN "abhaLinkedAt" TIMESTAMP(3),
  ADD COLUMN "abhaVerified" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "patient_profile_abhaNumber_key" ON "patient_profile"("abhaNumber");
CREATE INDEX "patient_profile_abhaAddress_idx" ON "patient_profile"("abhaAddress");

ALTER TABLE "doctor_profile" ADD COLUMN "abdmFacilityId" TEXT;
ALTER TABLE "clinic" ADD COLUMN "abdmFacilityId" TEXT;
