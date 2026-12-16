-- AlterTable
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '8';

-- CreateEnum
CREATE TYPE "FamilyRelationship" AS ENUM ('SELF', 'PARENT', 'SPOUSE', 'CHILD', 'OTHER');

-- CreateTable
CREATE TABLE "patient_family_member" (
    "id" TEXT NOT NULL,
    "patientProfileId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "relationship" "FamilyRelationship" NOT NULL,
    "dateOfBirth" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_family_member_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "appointment" ADD COLUMN "familyMemberId" TEXT;

-- CreateIndex
CREATE INDEX "patient_family_member_patientProfileId_idx" ON "patient_family_member"("patientProfileId");

-- CreateIndex
CREATE INDEX "appointment_familyMemberId_idx" ON "appointment"("familyMemberId");

-- AddForeignKey
ALTER TABLE "patient_family_member" ADD CONSTRAINT "patient_family_member_patientProfileId_fkey" FOREIGN KEY ("patientProfileId") REFERENCES "patient_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE SET NULL ON UPDATE CASCADE;
