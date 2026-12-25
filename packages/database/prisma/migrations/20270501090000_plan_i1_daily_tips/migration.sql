-- CreateTable
CREATE TABLE "health_tip" (
    "id" TEXT NOT NULL,
    "key" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'tip',
    "title" TEXT NOT NULL,
    "titleHi" TEXT,
    "body" TEXT NOT NULL,
    "bodyHi" TEXT,
    "answer" BOOLEAN,
    "topic" TEXT NOT NULL DEFAULT 'general',
    "audience" TEXT[],
    "months" INTEGER[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "doctorProfileId" TEXT,
    "clinicId" TEXT,
    "pinFrom" DATE,
    "pinUntil" DATE,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_tip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_tip_view" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tipId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "helpful" BOOLEAN,
    "choice" BOOLEAN,
    "correct" BOOLEAN,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_tip_view_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_tip_key_key" ON "health_tip"("key");

-- CreateIndex
CREATE INDEX "health_tip_kind_active_idx" ON "health_tip"("kind", "active");

-- CreateIndex
CREATE INDEX "health_tip_doctorProfileId_idx" ON "health_tip"("doctorProfileId");

-- CreateIndex
CREATE INDEX "health_tip_clinicId_idx" ON "health_tip"("clinicId");

-- CreateIndex
CREATE INDEX "health_tip_view_tipId_idx" ON "health_tip_view"("tipId");

-- CreateIndex
CREATE INDEX "health_tip_view_userId_day_idx" ON "health_tip_view"("userId", "day");

-- CreateIndex
CREATE UNIQUE INDEX "health_tip_view_userId_tipId_key" ON "health_tip_view"("userId", "tipId");

-- AddForeignKey
ALTER TABLE "health_tip_view" ADD CONSTRAINT "health_tip_view_tipId_fkey" FOREIGN KEY ("tipId") REFERENCES "health_tip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

