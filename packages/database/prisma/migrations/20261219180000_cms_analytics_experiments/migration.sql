
ALTER TABLE "cms_lead" ADD COLUMN     "variant" TEXT NOT NULL DEFAULT 'a';

-- CreateTable
CREATE TABLE "cms_section_stat" (
    "id" TEXT NOT NULL,
    "pageSlug" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "variant" TEXT NOT NULL DEFAULT 'a',
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cms_section_stat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cms_section_stat_pageSlug_day_idx" ON "cms_section_stat"("pageSlug", "day");

-- CreateIndex
CREATE UNIQUE INDEX "cms_section_stat_pageSlug_sectionId_variant_day_key" ON "cms_section_stat"("pageSlug", "sectionId", "variant", "day");

