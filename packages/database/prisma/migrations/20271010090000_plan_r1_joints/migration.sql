-- CreateTable
CREATE TABLE "joint_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "areas" TEXT[],
    "worseWith" TEXT[],
    "exerciseTime" TEXT,
    "familyAlerts" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "startedByDoctorId" TEXT,
    "reviewDay" TEXT,
    "shareFamily" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "joint_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "joint_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "pain" INTEGER,
    "stiffness" TEXT,
    "walk" TEXT,
    "exercised" BOOLEAN NOT NULL DEFAULT false,
    "flare" BOOLEAN NOT NULL DEFAULT false,
    "warnings" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "joint_day_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "joint_plan_userId_key" ON "joint_plan"("userId");

-- CreateIndex
CREATE INDEX "joint_plan_startedByDoctorId_idx" ON "joint_plan"("startedByDoctorId");

-- CreateIndex
CREATE UNIQUE INDEX "joint_day_userId_day_key" ON "joint_day"("userId", "day");

