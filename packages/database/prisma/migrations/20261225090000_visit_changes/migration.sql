-- AlterTable
ALTER TABLE "appointment" ADD COLUMN     "cancelledBy" TEXT,
ADD COLUMN     "providerChangedAt" TIMESTAMP(3),
ADD COLUMN     "rescheduleCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN     "changeCutoffHours" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "fullRefundHours" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN     "lateRefundPercent" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "maxReschedules" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "patientCanCancel" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "patientCanReschedule" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "visitPolicyOn" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "changeCutoffHours" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "fullRefundHours" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN     "lateRefundPercent" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "maxReschedules" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "patientCanCancel" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "patientCanReschedule" BOOLEAN NOT NULL DEFAULT true;

