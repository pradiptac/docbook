-- CreateTable
CREATE TABLE "quit_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "products" TEXT[],
    "perDay" INTEGER NOT NULL,
    "costPerDay" INTEGER NOT NULL,
    "quitDate" TEXT NOT NULL,
    "reasons" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'active',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "familyNotes" BOOLEAN NOT NULL DEFAULT true,
    "slipAlerts" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quit_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quit_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "cravings" INTEGER NOT NULL DEFAULT 0,
    "triggers" TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quit_day_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quit_plan_userId_key" ON "quit_plan"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "quit_day_userId_day_key" ON "quit_day"("userId", "day");

