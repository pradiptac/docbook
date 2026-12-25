-- AlterTable
ALTER TABLE "procedure_plan" ADD COLUMN     "expect" JSONB,
ADD COLUMN     "recoveryDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reviewAfterDays" INTEGER,
ADD COLUMN     "reviewKind" TEXT;

-- CreateTable
CREATE TABLE "procedure_checkin" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "day" INTEGER NOT NULL,
    "pain" INTEGER NOT NULL,
    "fever" BOOLEAN NOT NULL,
    "bleeding" TEXT NOT NULL,
    "swelling" TEXT NOT NULL,
    "note" TEXT,
    "photoKey" TEXT,
    "photoType" TEXT,
    "warn" BOOLEAN NOT NULL DEFAULT false,
    "reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "alertedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procedure_checkin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "procedure_checkin_warn_createdAt_idx" ON "procedure_checkin"("warn", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_checkin_planId_day_key" ON "procedure_checkin"("planId", "day");

-- AddForeignKey
ALTER TABLE "procedure_checkin" ADD CONSTRAINT "procedure_checkin_planId_fkey" FOREIGN KEY ("planId") REFERENCES "procedure_plan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
