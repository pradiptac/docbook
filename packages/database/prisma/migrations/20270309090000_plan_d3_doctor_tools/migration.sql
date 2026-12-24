-- Plan D3: morning brief setting and doctor quick replies.

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "morningBrief" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "morningBriefDate" TEXT;

-- CreateTable
CREATE TABLE "doctor_quick_reply" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctor_quick_reply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "doctor_quick_reply_doctorProfileId_uses_idx" ON "doctor_quick_reply"("doctorProfileId", "uses");
