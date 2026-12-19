-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "npsSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "inventory_item" ADD COLUMN     "alertedAt" TIMESTAMP(3),
ADD COLUMN     "expiryDate" DATE;

-- AlterTable
ALTER TABLE "notification_preference" ADD COLUMN     "digestEmail" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastClinicDigestAt" TIMESTAMP(3),
ADD COLUMN     "lastDoctorDigestAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "profile_view_day" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "profile_view_day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_feedback" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "clinicId" TEXT,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "handledAt" TIMESTAMP(3),
    "handledNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visit_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profile_view_day_kind_profileId_day_key" ON "profile_view_day"("kind", "profileId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "visit_feedback_appointmentId_key" ON "visit_feedback"("appointmentId");

-- CreateIndex
CREATE INDEX "visit_feedback_clinicId_createdAt_idx" ON "visit_feedback"("clinicId", "createdAt");

-- CreateIndex
CREATE INDEX "visit_feedback_doctorProfileId_createdAt_idx" ON "visit_feedback"("doctorProfileId", "createdAt");

-- AddForeignKey
ALTER TABLE "visit_feedback" ADD CONSTRAINT "visit_feedback_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

