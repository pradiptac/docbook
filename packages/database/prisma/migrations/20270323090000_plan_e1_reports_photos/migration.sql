-- Plan E1: photos in after-visit messages, report reviews.
ALTER TABLE "visit_message" ADD COLUMN     "contentType" TEXT,
ADD COLUMN     "objectKey" TEXT,
ADD COLUMN     "sizeBytes" INTEGER;
-- CreateTable
CREATE TABLE "report_review" (
    "id" TEXT NOT NULL,
    "healthRecordId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "question" TEXT,
    "status" TEXT NOT NULL DEFAULT 'requested',
    "verdict" TEXT,
    "reply" TEXT,
    "answeredAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "report_review_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "report_review_doctorProfileId_status_createdAt_idx" ON "report_review"("doctorProfileId", "status", "createdAt");
-- CreateIndex
CREATE INDEX "report_review_patientUserId_createdAt_idx" ON "report_review"("patientUserId", "createdAt");
-- CreateIndex
CREATE INDEX "report_review_healthRecordId_idx" ON "report_review"("healthRecordId");
-- AddForeignKey
ALTER TABLE "report_review" ADD CONSTRAINT "report_review_healthRecordId_fkey" FOREIGN KEY ("healthRecordId") REFERENCES "health_record"("id") ON DELETE CASCADE ON UPDATE CASCADE;
