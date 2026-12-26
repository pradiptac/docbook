-- CreateTable
CREATE TABLE "mind_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reminderTime" TEXT,
    "familyAlerts" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mind_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mind_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "mood" INTEGER NOT NULL,
    "tags" TEXT[],
    "note" TEXT,
    "bedtime" TEXT,
    "wakeTime" TEXT,
    "sleepMinutes" INTEGER,
    "rested" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mind_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mind_check" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "phqScore" INTEGER NOT NULL,
    "gadScore" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mind_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mind_plan_userId_key" ON "mind_plan"("userId");

-- CreateIndex
CREATE INDEX "mind_day_day_idx" ON "mind_day"("day");

-- CreateIndex
CREATE UNIQUE INDEX "mind_day_userId_day_key" ON "mind_day"("userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "mind_check_userId_day_key" ON "mind_check"("userId", "day");

