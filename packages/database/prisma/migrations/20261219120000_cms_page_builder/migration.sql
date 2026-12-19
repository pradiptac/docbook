-- Page builder: scheduled publishing and revision history.
ALTER TABLE "cms_page" ADD COLUMN "scheduledData" JSONB;
ALTER TABLE "cms_page" ADD COLUMN "scheduledAt" TIMESTAMP(3);
ALTER TABLE "cms_page" ADD COLUMN "scheduledById" TEXT;

CREATE TABLE "cms_page_revision" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "note" TEXT,
    "data" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cms_page_revision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_page_revision_pageId_createdAt_idx" ON "cms_page_revision"("pageId", "createdAt");

ALTER TABLE "cms_page_revision" ADD CONSTRAINT "cms_page_revision_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "cms_page"("id") ON DELETE CASCADE ON UPDATE CASCADE;
