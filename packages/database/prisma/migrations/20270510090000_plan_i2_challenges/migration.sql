-- CreateTable
CREATE TABLE "health_challenge" (
    "id" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'family',
    "joinCode" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_challenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_member" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "challenge_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_checkin" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "challenge_checkin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_cheer" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "fromUserId" TEXT NOT NULL,
    "toUserId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "challenge_cheer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_challenge_joinCode_key" ON "health_challenge"("joinCode");

-- CreateIndex
CREATE INDEX "health_challenge_doctorProfileId_idx" ON "health_challenge"("doctorProfileId");

-- CreateIndex
CREATE INDEX "health_challenge_clinicId_idx" ON "health_challenge"("clinicId");

-- CreateIndex
CREATE INDEX "health_challenge_endDate_idx" ON "health_challenge"("endDate");

-- CreateIndex
CREATE INDEX "challenge_member_userId_idx" ON "challenge_member"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_member_challengeId_userId_key" ON "challenge_member"("challengeId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_checkin_memberId_day_key" ON "challenge_checkin"("memberId", "day");

-- CreateIndex
CREATE INDEX "challenge_cheer_toUserId_idx" ON "challenge_cheer"("toUserId");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_cheer_challengeId_fromUserId_toUserId_day_key" ON "challenge_cheer"("challengeId", "fromUserId", "toUserId", "day");

-- AddForeignKey
ALTER TABLE "challenge_member" ADD CONSTRAINT "challenge_member_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "health_challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_checkin" ADD CONSTRAINT "challenge_checkin_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "challenge_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

