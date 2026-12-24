-- CreateEnum
CREATE TYPE "DeskPaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD');

-- AlterTable

-- AlterTable
ALTER TABLE "visit_feedback" ADD COLUMN     "reviewAskedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "staff_attendance" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "checkInAt" TIMESTAMP(3) NOT NULL,
    "checkOutAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "desk_payment" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "label" TEXT,
    "amountPaise" INTEGER NOT NULL,
    "method" "DeskPaymentMethod" NOT NULL,
    "date" DATE NOT NULL,
    "collectedById" TEXT NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "desk_payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "day_close" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "cashPaise" INTEGER NOT NULL,
    "upiPaise" INTEGER NOT NULL,
    "cardPaise" INTEGER NOT NULL,
    "onlinePaise" INTEGER NOT NULL,
    "countedCashPaise" INTEGER NOT NULL,
    "differencePaise" INTEGER NOT NULL,
    "visits" INTEGER NOT NULL,
    "note" TEXT,
    "closedById" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "day_close_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_attendance_clinicId_date_idx" ON "staff_attendance"("clinicId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_clinicId_userId_date_key" ON "staff_attendance"("clinicId", "userId", "date");

-- CreateIndex
CREATE INDEX "desk_payment_clinicId_date_idx" ON "desk_payment"("clinicId", "date");

-- CreateIndex
CREATE INDEX "desk_payment_appointmentId_idx" ON "desk_payment"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "day_close_clinicId_date_key" ON "day_close"("clinicId", "date");
