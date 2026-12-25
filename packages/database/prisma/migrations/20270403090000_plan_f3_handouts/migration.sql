-- CreateTable
CREATE TABLE "handout" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "bodyEn" TEXT NOT NULL,
    "bodyHi" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "uses" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "handout_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "visit_handout" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "handoutKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "bodyEn" TEXT NOT NULL,
    "bodyHi" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "visit_handout_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE INDEX "handout_doctorProfileId_idx" ON "handout"("doctorProfileId");
-- CreateIndex
CREATE UNIQUE INDEX "visit_handout_appointmentId_handoutKey_key" ON "visit_handout"("appointmentId", "handoutKey");
-- AddForeignKey
ALTER TABLE "handout" ADD CONSTRAINT "handout_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "visit_handout" ADD CONSTRAINT "visit_handout_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
