-- CreateTable
CREATE TABLE "procedure_plan" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT,
    "templateKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "place" TEXT,
    "costMin" INTEGER,
    "costMax" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "steps" JSONB NOT NULL,
    "checked" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "infoEn" TEXT NOT NULL,
    "infoHi" TEXT,
    "sentAt" TIMESTAMP(3),
    "acknowledgedAt" TIMESTAMP(3),
    "acknowledgedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedure_plan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "procedure_plan_patientUserId_scheduledAt_idx" ON "procedure_plan"("patientUserId", "scheduledAt");

-- CreateIndex
CREATE INDEX "procedure_plan_doctorProfileId_scheduledAt_idx" ON "procedure_plan"("doctorProfileId", "scheduledAt");

-- CreateIndex
CREATE INDEX "procedure_plan_status_scheduledAt_idx" ON "procedure_plan"("status", "scheduledAt");

-- AddForeignKey
ALTER TABLE "procedure_plan" ADD CONSTRAINT "procedure_plan_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
