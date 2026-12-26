-- CreateTable
CREATE TABLE "fall_event" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "minute" INTEGER,
    "place" TEXT NOT NULL,
    "hurt" TEXT NOT NULL DEFAULT 'none',
    "gotUp" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "byUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fall_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "home_safety" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "byUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_safety_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fall_risk_check" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "yes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "score" INTEGER NOT NULL,
    "byUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fall_risk_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fall_event_userId_day_idx" ON "fall_event"("userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "home_safety_userId_key" ON "home_safety"("userId");

-- CreateIndex
CREATE INDEX "fall_risk_check_userId_createdAt_idx" ON "fall_risk_check"("userId", "createdAt");
