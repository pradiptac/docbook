-- CreateTable
CREATE TABLE "sugar_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "conditions" TEXT[],
    "lowRisk" BOOLEAN NOT NULL DEFAULT false,
    "fastingLow" INTEGER NOT NULL DEFAULT 80,
    "fastingHigh" INTEGER NOT NULL DEFAULT 130,
    "afterMealHigh" INTEGER NOT NULL DEFAULT 180,
    "sysHigh" INTEGER NOT NULL DEFAULT 140,
    "diaHigh" INTEGER NOT NULL DEFAULT 90,
    "targetsByDoctorId" TEXT,
    "reminderTime" TEXT,
    "familyAlerts" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sugar_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sugar_check" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sugar_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sugar_plan_userId_key" ON "sugar_plan"("userId");

-- CreateIndex
CREATE INDEX "sugar_check_userId_kind_idx" ON "sugar_check"("userId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "sugar_check_userId_kind_day_key" ON "sugar_check"("userId", "kind", "day");

