-- AlterTable
ALTER TABLE "health_share_link" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'health';

-- CreateTable
CREATE TABLE "home_medicine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "strength" TEXT,
    "form" TEXT,
    "quantity" TEXT,
    "expiresOn" DATE,
    "note" TEXT,
    "expiryNotifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_medicine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "home_medicine_userId_idx" ON "home_medicine"("userId");

-- CreateIndex
CREATE INDEX "home_medicine_expiresOn_idx" ON "home_medicine"("expiresOn");

