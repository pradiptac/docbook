-- CreateTable
CREATE TABLE "test_guide_edit" (
    "slug" TEXT NOT NULL,
    "data" JSONB,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "reviewerDoctorId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedHash" TEXT,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_guide_edit_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE INDEX "test_guide_edit_reviewerDoctorId_idx" ON "test_guide_edit"("reviewerDoctorId");

-- AddForeignKey
ALTER TABLE "test_guide_edit" ADD CONSTRAINT "test_guide_edit_reviewerDoctorId_fkey" FOREIGN KEY ("reviewerDoctorId") REFERENCES "doctor_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
