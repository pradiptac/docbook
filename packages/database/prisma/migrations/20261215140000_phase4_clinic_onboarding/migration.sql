-- CreateEnum
CREATE TYPE "ClinicOnboardingStep" AS ENUM ('ORGANIZATION', 'BRANCHES', 'DOCUMENTS', 'REVIEW', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "ClinicDocumentType" AS ENUM ('LOGO', 'GST_CERTIFICATE', 'TRADE_LICENSE', 'CLINIC_PHOTO', 'OTHER');

-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '4';

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "gstin" TEXT,
ADD COLUMN     "legalName" TEXT,
ADD COLUMN     "logoObjectKey" TEXT,
ADD COLUMN     "onboardingStep" "ClinicOnboardingStep" NOT NULL DEFAULT 'ORGANIZATION',
ADD COLUMN     "registrationNumber" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "submittedAt" TIMESTAMP(3),
ADD COLUMN     "websiteUrl" TEXT;

-- CreateIndex
CREATE INDEX "clinic_verificationStatus_idx" ON "clinic"("verificationStatus");

-- CreateTable
CREATE TABLE "clinic_branch" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pinCode" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "contactPhone" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinic_branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinic_document" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "type" "ClinicDocumentType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "objectKey" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinic_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "clinic_branch_clinicId_idx" ON "clinic_branch"("clinicId");

-- CreateIndex
CREATE INDEX "clinic_branch_city_state_idx" ON "clinic_branch"("city", "state");

-- CreateIndex
CREATE UNIQUE INDEX "clinic_branch_clinicId_slug_key" ON "clinic_branch"("clinicId", "slug");

-- CreateIndex
CREATE INDEX "clinic_document_clinicId_idx" ON "clinic_document"("clinicId");

-- AddForeignKey
ALTER TABLE "clinic_branch" ADD CONSTRAINT "clinic_branch_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_document" ADD CONSTRAINT "clinic_document_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
