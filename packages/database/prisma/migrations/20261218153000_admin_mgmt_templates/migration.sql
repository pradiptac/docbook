-- CreateEnum
CREATE TYPE "FacilityType" AS ENUM ('CLINIC', 'HOSPITAL', 'DIAGNOSTIC_CENTRE', 'POLYCLINIC', 'OTHER');

-- CreateEnum
CREATE TYPE "LandingTargetType" AS ENUM ('DOCTOR', 'CLINIC');

-- AlterTable doctor_profile
ALTER TABLE "doctor_profile" ADD COLUMN "bufferMin" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "doctor_profile" ADD COLUMN "landingTemplateId" TEXT;
ALTER TABLE "doctor_profile" ADD COLUMN "landingTemplateOverrides" JSONB;

-- AlterTable clinic
ALTER TABLE "clinic" ADD COLUMN "facilityType" "FacilityType" NOT NULL DEFAULT 'CLINIC';
ALTER TABLE "clinic" ADD COLUMN "landingTemplateId" TEXT;
ALTER TABLE "clinic" ADD COLUMN "landingTemplateOverrides" JSONB;

-- AlterTable clinic_branch
ALTER TABLE "clinic_branch" ADD COLUMN "operatingHours" JSONB;

-- AlterTable clinic_doctor_association
ALTER TABLE "clinic_doctor_association" ADD COLUMN "departmentId" TEXT;
ALTER TABLE "clinic_doctor_association" ADD COLUMN "roomLabel" TEXT;
ALTER TABLE "clinic_doctor_association" ADD COLUMN "feeOverridePaise" INTEGER;

-- AlterTable clinic_doctor_schedule
ALTER TABLE "clinic_doctor_schedule" ADD COLUMN "bufferMin" INTEGER NOT NULL DEFAULT 0;

-- CreateTable landing_template
CREATE TABLE "landing_template" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "targetType" "LandingTargetType" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "previewImage" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "config" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "landing_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable cms_page
CREATE TABLE "cms_page" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "draftData" JSONB NOT NULL,
    "publishedData" JSONB,
    "seoTitle" TEXT,
    "seoDescription" TEXT,
    "ogImageUrl" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3),
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_page_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "landing_template_key_key" ON "landing_template"("key");
CREATE INDEX "landing_template_targetType_isEnabled_idx" ON "landing_template"("targetType", "isEnabled");
CREATE UNIQUE INDEX "cms_page_slug_key" ON "cms_page"("slug");
CREATE INDEX "doctor_profile_landingTemplateId_idx" ON "doctor_profile"("landingTemplateId");
CREATE INDEX "clinic_facilityType_idx" ON "clinic"("facilityType");
CREATE INDEX "clinic_landingTemplateId_idx" ON "clinic"("landingTemplateId");
CREATE INDEX "clinic_doctor_association_departmentId_idx" ON "clinic_doctor_association"("departmentId");

-- AddForeignKey
ALTER TABLE "clinic_doctor_association" ADD CONSTRAINT "clinic_doctor_association_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "doctor_profile" ADD CONSTRAINT "doctor_profile_landingTemplateId_fkey" FOREIGN KEY ("landingTemplateId") REFERENCES "landing_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "clinic" ADD CONSTRAINT "clinic_landingTemplateId_fkey" FOREIGN KEY ("landingTemplateId") REFERENCES "landing_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;
