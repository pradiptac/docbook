-- CreateTable
CREATE TABLE "activity_day" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "personKey" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "steps" INTEGER,
    "distanceM" INTEGER,
    "calories" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "personKey" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "effort" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_session_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_day_userId_date_idx" ON "activity_day"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "activity_day_personKey_date_key" ON "activity_day"("personKey", "date");

-- CreateIndex
CREATE INDEX "activity_session_personKey_date_idx" ON "activity_session"("personKey", "date");

-- CreateIndex
CREATE INDEX "activity_session_userId_date_idx" ON "activity_session"("userId", "date");

-- AddForeignKey
ALTER TABLE "activity_day" ADD CONSTRAINT "activity_day_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_day" ADD CONSTRAINT "activity_day_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_session" ADD CONSTRAINT "activity_session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_session" ADD CONSTRAINT "activity_session_familyMemberId_fkey" FOREIGN KEY ("familyMemberId") REFERENCES "patient_family_member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

