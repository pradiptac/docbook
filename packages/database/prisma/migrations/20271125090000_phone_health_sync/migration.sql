-- Health tracker phase 2: steps, sleep, heart rate and readings from the phone health app.
-- AlterTable
ALTER TABLE "activity_day" ADD COLUMN     "restingPulse" INTEGER,
ADD COLUMN     "sleepMinutes" INTEGER;

-- AlterTable
ALTER TABLE "activity_session" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "startAt" TIMESTAMP(3),
ALTER COLUMN "effort" DROP NOT NULL;

-- AlterTable
ALTER TABLE "vital_reading" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "source" TEXT;

-- CreateTable
CREATE TABLE "heart_rate_hour" (
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "hour" INTEGER NOT NULL,
    "low" INTEGER NOT NULL,
    "avg" INTEGER NOT NULL,
    "high" INTEGER NOT NULL,

    CONSTRAINT "heart_rate_hour_pkey" PRIMARY KEY ("userId","date","hour")
);

-- CreateTable
CREATE TABLE "phone_health_link" (
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "kinds" TEXT[],
    "skipIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSyncAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "phone_health_link_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "activity_session_userId_externalId_key" ON "activity_session"("userId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "vital_reading_ownerUserId_externalId_key" ON "vital_reading"("ownerUserId", "externalId");

-- AddForeignKey
ALTER TABLE "heart_rate_hour" ADD CONSTRAINT "heart_rate_hour_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_health_link" ADD CONSTRAINT "phone_health_link_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
