

-- AlterTable
ALTER TABLE "coupon" ADD COLUMN     "ownerUserId" TEXT;

-- CreateTable
CREATE TABLE "care_point_entry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_point_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "care_point_entry_userId_createdAt_idx" ON "care_point_entry"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "care_point_entry_userId_reason_refId_key" ON "care_point_entry"("userId", "reason", "refId");

-- CreateIndex
CREATE INDEX "coupon_ownerUserId_idx" ON "coupon"("ownerUserId");
