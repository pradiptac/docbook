-- CreateTable
CREATE TABLE "pregnancy" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "lmpDate" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "outcome" TEXT,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pregnancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pregnancy_check" (
    "id" TEXT NOT NULL,
    "pregnancyId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "doneOn" DATE,
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pregnancy_check_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kick_count" (
    "id" TEXT NOT NULL,
    "pregnancyId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "minutes" INTEGER NOT NULL,
    "kicks" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kick_count_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_log" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "startOn" DATE NOT NULL,
    "endOn" DATE,
    "flow" TEXT,
    "symptoms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_settings" (
    "ownerUserId" TEXT NOT NULL,
    "shareWithDoctors" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cycle_settings_pkey" PRIMARY KEY ("ownerUserId")
);

-- CreateIndex
CREATE INDEX "pregnancy_ownerUserId_status_idx" ON "pregnancy"("ownerUserId", "status");

-- CreateIndex
CREATE INDEX "pregnancy_status_dueDate_idx" ON "pregnancy"("status", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "pregnancy_check_pregnancyId_itemKey_key" ON "pregnancy_check"("pregnancyId", "itemKey");

-- CreateIndex
CREATE INDEX "kick_count_pregnancyId_startedAt_idx" ON "kick_count"("pregnancyId", "startedAt");

-- CreateIndex
CREATE INDEX "period_log_ownerUserId_startOn_idx" ON "period_log"("ownerUserId", "startOn");

-- AddForeignKey
ALTER TABLE "pregnancy_check" ADD CONSTRAINT "pregnancy_check_pregnancyId_fkey" FOREIGN KEY ("pregnancyId") REFERENCES "pregnancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kick_count" ADD CONSTRAINT "kick_count_pregnancyId_fkey" FOREIGN KEY ("pregnancyId") REFERENCES "pregnancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
