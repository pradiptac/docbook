-- Plan E2: doctor's patient notes and tags, tag messages, visit note templates.
ALTER TABLE "announcement" ADD COLUMN     "tag" TEXT;
-- CreateTable
CREATE TABLE "doctor_patient_note" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "patientUserId" TEXT NOT NULL,
    "familyMemberId" TEXT,
    "patientKey" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "doctor_patient_note_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "visit_note_template" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "chiefComplaint" TEXT,
    "examination" TEXT,
    "assessment" TEXT,
    "plan" TEXT,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "visit_note_template_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "doctor_patient_note_doctorProfileId_idx" ON "doctor_patient_note"("doctorProfileId");
-- CreateIndex
CREATE UNIQUE INDEX "doctor_patient_note_doctorProfileId_patientKey_key" ON "doctor_patient_note"("doctorProfileId", "patientKey");
-- CreateIndex
CREATE INDEX "visit_note_template_doctorProfileId_idx" ON "visit_note_template"("doctorProfileId");
