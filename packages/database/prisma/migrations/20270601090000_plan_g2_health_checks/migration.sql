-- AlterTable
ALTER TABLE "patient_health_profile" ADD COLUMN     "heightCm" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "health_check" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "answers" INTEGER[],
    "score" INTEGER NOT NULL,
    "level" TEXT NOT NULL,
    "selfHarm" BOOLEAN NOT NULL DEFAULT false,
    "shared" BOOLEAN NOT NULL DEFAULT false,
    "remindAt" TIMESTAMP(3),
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_check_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "health_check_userId_kind_createdAt_idx" ON "health_check"("userId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "health_check_remindAt_idx" ON "health_check"("remindAt");

-- AddForeignKey
ALTER TABLE "health_check" ADD CONSTRAINT "health_check_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
