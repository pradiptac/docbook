-- Google Maps URL for doctor chambers and clinic branches.

ALTER TABLE "doctor_practice_location" ADD COLUMN IF NOT EXISTS "googleMapsUrl" TEXT;
ALTER TABLE "clinic_branch" ADD COLUMN IF NOT EXISTS "googleMapsUrl" TEXT;
