-- AlterTable

-- AlterTable

-- AlterTable
ALTER TABLE "patient_profile" ADD COLUMN     "diaryShared" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "health_diary_entry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "mood" INTEGER NOT NULL,
    "energy" INTEGER,
    "sleepHours" DOUBLE PRECISION,
    "pain" INTEGER,
    "symptoms" TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_diary_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_goal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "target" DOUBLE PRECISION NOT NULL,
    "target2" DOUBLE PRECISION,
    "startValue" DOUBLE PRECISION,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "achievedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_goal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_card" (
    "id" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "subjectKey" TEXT NOT NULL,
    "bloodGroup" TEXT,
    "conditions" TEXT[],
    "contacts" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "token" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "lastViewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "emergency_card_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_diary_entry_userId_date_key" ON "health_diary_entry"("userId", "date");

-- CreateIndex
CREATE INDEX "health_goal_userId_endedAt_idx" ON "health_goal"("userId", "endedAt");

-- CreateIndex
CREATE UNIQUE INDEX "emergency_card_subjectKey_key" ON "emergency_card"("subjectKey");

-- CreateIndex
CREATE UNIQUE INDEX "emergency_card_token_key" ON "emergency_card"("token");

-- CreateIndex
CREATE INDEX "emergency_card_ownerUserId_idx" ON "emergency_card"("ownerUserId");


-- One active goal per kind and person.
CREATE UNIQUE INDEX "health_goal_one_active_per_kind" ON "health_goal"("userId", "kind") WHERE "endedAt" IS NULL;
