
-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "riskNudgedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "inventory_item" ADD COLUMN     "orderedAt" TIMESTAMP(3),
ADD COLUMN     "orderedQty" INTEGER;

-- AlterTable
ALTER TABLE "recall_reminder" ADD COLUMN     "campaignId" TEXT;

-- CreateTable
CREATE TABLE "inventory_movement" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "quantityAfter" INTEGER NOT NULL,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recall_campaign" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT,
    "doctorProfileId" TEXT,
    "reason" TEXT,
    "forDoctorId" TEXT,
    "message" TEXT,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recall_campaign_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_movement_itemId_createdAt_idx" ON "inventory_movement"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "inventory_movement_clinicId_createdAt_idx" ON "inventory_movement"("clinicId", "createdAt");

-- CreateIndex
CREATE INDEX "recall_campaign_clinicId_createdAt_idx" ON "recall_campaign"("clinicId", "createdAt");

-- CreateIndex
CREATE INDEX "recall_campaign_doctorProfileId_createdAt_idx" ON "recall_campaign"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE INDEX "recall_reminder_campaignId_idx" ON "recall_reminder"("campaignId");

-- AddForeignKey
ALTER TABLE "inventory_movement" ADD CONSTRAINT "inventory_movement_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "inventory_item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
