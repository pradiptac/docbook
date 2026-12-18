-- AlterEnum
ALTER TYPE "LandingTargetType" ADD VALUE IF NOT EXISTS 'HOME';
ALTER TYPE "LandingTargetType" ADD VALUE IF NOT EXISTS 'GENERAL';

-- AlterTable CmsPage
ALTER TABLE "cms_page" ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'general';
ALTER TABLE "cms_page" ADD COLUMN IF NOT EXISTS "bodyHtml" TEXT;
ALTER TABLE "cms_page" ADD COLUMN IF NOT EXISTS "landingTemplateId" TEXT;

CREATE INDEX IF NOT EXISTS "cms_page_category_status_idx" ON "cms_page"("category", "status");
CREATE INDEX IF NOT EXISTS "cms_page_landingTemplateId_idx" ON "cms_page"("landingTemplateId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cms_page_landingTemplateId_fkey'
  ) THEN
    ALTER TABLE "cms_page"
      ADD CONSTRAINT "cms_page_landingTemplateId_fkey"
      FOREIGN KEY ("landingTemplateId") REFERENCES "landing_template"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

UPDATE "cms_page" SET "category" = 'home' WHERE "slug" = 'frontpage' AND "category" = 'general';
