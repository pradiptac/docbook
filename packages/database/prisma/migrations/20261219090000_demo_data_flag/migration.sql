-- Seed/QA data flag: hidden from public discovery and purgeable by admins.
ALTER TABLE "doctor_profile" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "clinic" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
