-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "letterheadFooter" TEXT,
ADD COLUMN     "letterheadTagline" TEXT;

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "signatureObjectKey" TEXT;

-- AlterTable
ALTER TABLE "prescription" ADD COLUMN     "advice" TEXT,
ADD COLUMN     "complaints" TEXT,
ADD COLUMN     "currentVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "diagnosis" TEXT,
ADD COLUMN     "followUpDate" DATE,
ADD COLUMN     "rxNumber" TEXT,
ADD COLUMN     "signedAt" TIMESTAMP(3),
ADD COLUMN     "testsAdvised" TEXT;

-- AlterTable
ALTER TABLE "prescription_item" ADD COLUMN     "form" TEXT,
ADD COLUMN     "genericName" TEXT,
ADD COLUMN     "quantity" TEXT,
ADD COLUMN     "route" TEXT,
ADD COLUMN     "timing" TEXT;

-- CreateTable
CREATE TABLE "prescription_version" (
    "id" TEXT NOT NULL,
    "prescriptionId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "verifyCode" TEXT NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "signedByUserId" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "replacedAt" TIMESTAMP(3),

    CONSTRAINT "prescription_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prescription_version_verifyCode_key" ON "prescription_version"("verifyCode");

-- CreateIndex
CREATE UNIQUE INDEX "prescription_version_prescriptionId_version_key" ON "prescription_version"("prescriptionId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "prescription_rxNumber_key" ON "prescription"("rxNumber");

-- AddForeignKey
ALTER TABLE "prescription_version" ADD CONSTRAINT "prescription_version_prescriptionId_fkey" FOREIGN KEY ("prescriptionId") REFERENCES "prescription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Running number for RX-YYYY-NNNNNN
CREATE SEQUENCE IF NOT EXISTS "prescription_rx_seq" START 1;
