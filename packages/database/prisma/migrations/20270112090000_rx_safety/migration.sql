-- CreateTable
CREATE TABLE "patient_health_profile" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "subjectKey" TEXT NOT NULL,
    "allergies" TEXT[],
    "sex" TEXT,
    "dateOfBirth" DATE,
    "pregnancy" TEXT,
    "pregnancyAt" TIMESTAMP(3),
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_health_profile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "patient_health_profile_subjectKey_key" ON "patient_health_profile"("subjectKey");

-- CreateIndex
CREATE INDEX "patient_health_profile_ownerUserId_idx" ON "patient_health_profile"("ownerUserId");

-- Vitamin D3 60,000 IU is a weekly dose, not a daily one.
UPDATE "medicine_catalog" SET "frequency" = 'Once a week', "duration" = '8 weeks'
WHERE "name" = 'Vitamin D3 (cholecalciferol)' AND "strength" = '60000 IU';
