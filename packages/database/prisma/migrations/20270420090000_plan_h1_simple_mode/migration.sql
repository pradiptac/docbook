-- AlterTable
ALTER TABLE "patient_profile" ADD COLUMN     "simpleMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "simpleModeBy" TEXT;
