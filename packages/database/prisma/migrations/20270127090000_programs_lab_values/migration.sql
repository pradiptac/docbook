-- CreateTable
CREATE TABLE "health_program" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT,
    "kind" TEXT NOT NULL,
    "targetsJson" JSONB NOT NULL,
    "logEveryDays" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "startDate" DATE NOT NULL,
    "endedAt" TIMESTAMP(3),
    "lastNudgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_value" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "test" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "takenOn" DATE NOT NULL,
    "recordId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_value_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_program_patientUserId_endedAt_idx" ON "health_program"("patientUserId", "endedAt");

-- CreateIndex
CREATE INDEX "health_program_doctorProfileId_endedAt_idx" ON "health_program"("doctorProfileId", "endedAt");

-- CreateIndex
CREATE INDEX "health_program_endedAt_lastNudgedAt_idx" ON "health_program"("endedAt", "lastNudgedAt");

-- CreateIndex
CREATE INDEX "lab_value_ownerUserId_test_takenOn_idx" ON "lab_value"("ownerUserId", "test", "takenOn");
