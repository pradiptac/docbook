-- AlterTable

-- AlterTable

-- AlterTable
ALTER TABLE "health_event_signup" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "attendedSessionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "checkedInAt" TIMESTAMP(3),
ADD COLUMN     "walkIn" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "userId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "health_event_reading" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "signupId" TEXT NOT NULL,
    "systolic" INTEGER,
    "diastolic" INTEGER,
    "sugar" INTEGER,
    "sugarContext" TEXT,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "bmi" DOUBLE PRECISION,
    "note" TEXT,
    "flags" JSONB NOT NULL DEFAULT '[]',
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "vitalIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "takenByUserId" TEXT NOT NULL,
    "takenByName" TEXT NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_event_reading_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_event_reading_signupId_key" ON "health_event_reading"("signupId");

-- CreateIndex
CREATE INDEX "health_event_reading_eventId_idx" ON "health_event_reading"("eventId");

-- AddForeignKey
ALTER TABLE "health_event_reading" ADD CONSTRAINT "health_event_reading_signupId_fkey" FOREIGN KEY ("signupId") REFERENCES "health_event_signup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

