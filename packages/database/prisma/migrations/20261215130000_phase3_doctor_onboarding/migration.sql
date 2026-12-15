-- CreateEnum
CREATE TYPE "DoctorGender" AS ENUM ('FEMALE', 'MALE', 'OTHER', 'UNSPECIFIED');

-- CreateEnum
CREATE TYPE "DoctorOnboardingStep" AS ENUM ('PROFESSIONAL', 'PRACTICE', 'CONSULTATION', 'AVAILABILITY', 'DOCUMENTS', 'REVIEW', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "DoctorDocumentType" AS ENUM ('PROFILE_PHOTO', 'MEDICAL_REGISTRATION', 'QUALIFICATION_CERTIFICATE', 'OTHER');

-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '3';

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "advanceBookingDays" INTEGER DEFAULT 30,
ADD COLUMN     "appointmentDurationMin" INTEGER DEFAULT 30,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "bookingNoticeHours" INTEGER DEFAULT 2,
ADD COLUMN     "consultationFeePaise" INTEGER,
ADD COLUMN     "followUpFeePaise" INTEGER,
ADD COLUMN     "gender" "DoctorGender" NOT NULL DEFAULT 'UNSPECIFIED',
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "onboardingStep" "DoctorOnboardingStep" NOT NULL DEFAULT 'PROFESSIONAL',
ADD COLUMN     "photoObjectKey" TEXT,
ADD COLUMN     "registrationCouncil" TEXT,
ADD COLUMN     "registrationNumber" TEXT,
ADD COLUMN     "registrationYear" INTEGER,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "slug" TEXT NOT NULL,
ADD COLUMN     "submittedAt" TIMESTAMP(3),
ADD COLUMN     "weeklyAvailability" JSONB,
ADD COLUMN     "yearsExperience" INTEGER;

-- CreateTable
CREATE TABLE "speciality" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "speciality_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_speciality" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "specialityId" TEXT NOT NULL,

    CONSTRAINT "doctor_speciality_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_qualification" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "year" INTEGER,

    CONSTRAINT "doctor_qualification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_practice_location" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pinCode" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "contactPhone" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "isPrimary" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctor_practice_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_document" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "type" "DoctorDocumentType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "objectKey" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "speciality_name_key" ON "speciality"("name");

-- CreateIndex
CREATE UNIQUE INDEX "speciality_slug_key" ON "speciality"("slug");

-- CreateIndex
CREATE INDEX "doctor_speciality_specialityId_idx" ON "doctor_speciality"("specialityId");

-- CreateIndex
CREATE UNIQUE INDEX "doctor_speciality_doctorProfileId_specialityId_key" ON "doctor_speciality"("doctorProfileId", "specialityId");

-- CreateIndex
CREATE INDEX "doctor_qualification_doctorProfileId_idx" ON "doctor_qualification"("doctorProfileId");

-- CreateIndex
CREATE INDEX "doctor_practice_location_doctorProfileId_idx" ON "doctor_practice_location"("doctorProfileId");

-- CreateIndex
CREATE INDEX "doctor_practice_location_city_idx" ON "doctor_practice_location"("city");

-- CreateIndex
CREATE INDEX "doctor_document_doctorProfileId_idx" ON "doctor_document"("doctorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "doctor_profile_slug_key" ON "doctor_profile"("slug");

-- CreateIndex
CREATE INDEX "doctor_profile_verificationStatus_idx" ON "doctor_profile"("verificationStatus");

-- AddForeignKey
ALTER TABLE "doctor_speciality" ADD CONSTRAINT "doctor_speciality_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_speciality" ADD CONSTRAINT "doctor_speciality_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_qualification" ADD CONSTRAINT "doctor_qualification_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_practice_location" ADD CONSTRAINT "doctor_practice_location_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_document" ADD CONSTRAINT "doctor_document_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
