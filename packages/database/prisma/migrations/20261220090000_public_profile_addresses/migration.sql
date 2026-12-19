
ALTER TABLE "clinic" ADD COLUMN     "slugChangedAt" TIMESTAMP(3);

ALTER TABLE "doctor_profile" ADD COLUMN     "slugChangedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "slug_redirect" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "oldSlug" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "slug_redirect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "slug_redirect_kind_targetId_idx" ON "slug_redirect"("kind", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "slug_redirect_kind_oldSlug_key" ON "slug_redirect"("kind", "oldSlug");

