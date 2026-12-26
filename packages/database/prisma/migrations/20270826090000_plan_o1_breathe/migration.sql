-- CreateTable
CREATE TABLE "breathe_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "reliever" TEXT NOT NULL,
    "preventer" TEXT,
    "preventerDose" TEXT,
    "inhalers" TEXT[],
    "bestPeakFlow" INTEGER,
    "triggers" TEXT[],
    "amberNote" TEXT,
    "redNote" TEXT,
    "doctorPhone" TEXT,
    "redAlerts" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "techniqueType" TEXT,
    "techniqueDay" TEXT,
    "techniqueMissed" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "breathe_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breathe_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "feel" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "relieverPuffs" INTEGER NOT NULL DEFAULT 0,
    "nightWaking" BOOLEAN NOT NULL DEFAULT false,
    "peakFlow" INTEGER,
    "redFlags" TEXT[],
    "triggers" TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "breathe_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "breathe_control_check" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "answers" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "breathe_control_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "breathe_plan_userId_key" ON "breathe_plan"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "breathe_day_userId_day_key" ON "breathe_day"("userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "breathe_control_check_userId_month_key" ON "breathe_control_check"("userId", "month");

