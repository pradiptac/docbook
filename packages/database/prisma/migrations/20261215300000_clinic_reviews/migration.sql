-- CreateTable
CREATE TABLE "clinic_review" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "moderationNote" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "moderatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clinic_review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clinic_review_appointmentId_key" ON "clinic_review"("appointmentId");

-- CreateIndex
CREATE INDEX "clinic_review_clinicId_createdAt_idx" ON "clinic_review"("clinicId", "createdAt");

-- CreateIndex
CREATE INDEX "clinic_review_patientUserId_idx" ON "clinic_review"("patientUserId");

-- CreateIndex
CREATE INDEX "clinic_review_flagged_hidden_idx" ON "clinic_review"("flagged", "hidden");

-- AddForeignKey
ALTER TABLE "clinic_review" ADD CONSTRAINT "clinic_review_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_review" ADD CONSTRAINT "clinic_review_patientUserId_fkey" FOREIGN KEY ("patientUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic_review" ADD CONSTRAINT "clinic_review_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
