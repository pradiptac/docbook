-- CreateTable
CREATE TABLE "diet_plan" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT,
    "templateKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "foodType" TEXT NOT NULL DEFAULT 'veg',
    "meals" JSONB NOT NULL,
    "avoid" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "enjoy" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "waterGlasses" INTEGER NOT NULL DEFAULT 8,
    "weeks" INTEGER NOT NULL DEFAULT 4,
    "startsOn" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "note" TEXT,
    "noteHi" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "diet_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_plan_log" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "meals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "plate" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "water" INTEGER NOT NULL DEFAULT 0,
    "avoided" BOOLEAN,
    "weightKg" DOUBLE PRECISION,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "diet_plan_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "diet_plan_patientUserId_status_idx" ON "diet_plan"("patientUserId", "status");

-- CreateIndex
CREATE INDEX "diet_plan_doctorProfileId_status_idx" ON "diet_plan"("doctorProfileId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "diet_plan_log_planId_day_key" ON "diet_plan_log"("planId", "day");

-- AddForeignKey
ALTER TABLE "diet_plan" ADD CONSTRAINT "diet_plan_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_plan_log" ADD CONSTRAINT "diet_plan_log_planId_fkey" FOREIGN KEY ("planId") REFERENCES "diet_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

