-- CreateTable
CREATE TABLE "exercise_plan" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "doctorUserId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "appointmentId" TEXT,
    "templateKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "items" JSONB NOT NULL,
    "daysPerWeek" INTEGER NOT NULL DEFAULT 7,
    "weeks" INTEGER NOT NULL DEFAULT 4,
    "startsOn" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "note" TEXT,
    "noteHi" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_plan_log" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "done" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pain" INTEGER,
    "hurt" BOOLEAN NOT NULL DEFAULT false,
    "hurtItem" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_plan_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exercise_plan_patientUserId_status_idx" ON "exercise_plan"("patientUserId", "status");

-- CreateIndex
CREATE INDEX "exercise_plan_doctorProfileId_status_idx" ON "exercise_plan"("doctorProfileId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_plan_log_planId_day_key" ON "exercise_plan_log"("planId", "day");

-- AddForeignKey
ALTER TABLE "exercise_plan" ADD CONSTRAINT "exercise_plan_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_plan_log" ADD CONSTRAINT "exercise_plan_log_planId_fkey" FOREIGN KEY ("planId") REFERENCES "exercise_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

