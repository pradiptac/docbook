-- AlterTable

-- AlterTable

-- AlterTable
ALTER TABLE "health_event" ADD COLUMN     "leaflets" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "thankYouNote" TEXT,
ADD COLUMN     "thankYouSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "health_event_reading" ADD COLUMN     "callNote" TEXT,
ADD COLUMN     "callStatus" TEXT,
ADD COLUMN     "callUpdatedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "health_event_feedback" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "recommend" BOOLEAN,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_event_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_event_feedback_userId_idx" ON "health_event_feedback"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "health_event_feedback_eventId_userId_key" ON "health_event_feedback"("eventId", "userId");

-- AddForeignKey
ALTER TABLE "health_event_feedback" ADD CONSTRAINT "health_event_feedback_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "health_event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

