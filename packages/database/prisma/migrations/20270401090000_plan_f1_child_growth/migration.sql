-- AlterTable
ALTER TABLE "patient_family_member" ADD COLUMN     "sex" TEXT;

-- CreateTable
CREATE TABLE "growth_measurement" (
    "id" TEXT NOT NULL,
    "familyMemberId" TEXT NOT NULL,
    "measuredOn" DATE NOT NULL,
    "weightKg" DOUBLE PRECISION,
    "heightCm" DOUBLE PRECISION,
    "headCm" DOUBLE PRECISION,
    "source" TEXT NOT NULL DEFAULT 'home',
    "recordedById" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "growth_measurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestone_check" (
    "id" TEXT NOT NULL,
    "familyMemberId" TEXT NOT NULL,
    "milestoneKey" TEXT NOT NULL,
    "checkedOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "milestone_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "growth_measurement_familyMemberId_measuredOn_idx" ON "growth_measurement"("familyMemberId", "measuredOn");

-- CreateIndex
CREATE UNIQUE INDEX "milestone_check_familyMemberId_milestoneKey_key" ON "milestone_check"("familyMemberId", "milestoneKey");

-- AddForeignKey
ALTER TABLE "growth_measurement" ADD CONSTRAINT "growth_measurement_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_check" ADD CONSTRAINT "milestone_check_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

