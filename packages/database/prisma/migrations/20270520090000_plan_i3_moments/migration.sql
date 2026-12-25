-- CreateTable
CREATE TABLE "health_alert" (
    "id" TEXT NOT NULL,
    "key" TEXT,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "body" TEXT NOT NULL,
    "bodyHi" TEXT,
    "topic" TEXT NOT NULL DEFAULT 'season',
    "level" TEXT NOT NULL DEFAULT 'info',
    "cities" TEXT[],
    "months" INTEGER[],
    "startsOn" DATE,
    "endsOn" DATE,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_moment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "notifiedAt" TIMESTAMP(3),
    "dismissedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_moment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkup_done" (
    "id" TEXT NOT NULL,
    "subjectKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "doneOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkup_done_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_alert_key_key" ON "health_alert"("key");

-- CreateIndex
CREATE INDEX "health_alert_active_idx" ON "health_alert"("active");

-- CreateIndex
CREATE UNIQUE INDEX "patient_moment_userId_key_key" ON "patient_moment"("userId", "key");

-- CreateIndex
CREATE INDEX "checkup_done_userId_idx" ON "checkup_done"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "checkup_done_subjectKey_itemKey_year_key" ON "checkup_done"("subjectKey", "itemKey", "year");

