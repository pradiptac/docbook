-- CreateTable
CREATE TABLE "daily_checkin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dueMinute" INTEGER NOT NULL DEFAULT 600,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "setByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_checkin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_checkin_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ok',
    "feelings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,
    "byUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_checkin_day_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_checkin_userId_key" ON "daily_checkin"("userId");

-- CreateIndex
CREATE INDEX "daily_checkin_active_idx" ON "daily_checkin"("active");

-- CreateIndex
CREATE UNIQUE INDEX "daily_checkin_day_userId_day_key" ON "daily_checkin_day"("userId", "day");

-- CreateIndex
CREATE INDEX "daily_checkin_day_day_idx" ON "daily_checkin_day"("day");
