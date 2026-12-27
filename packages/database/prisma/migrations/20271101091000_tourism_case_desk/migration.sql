-- Medical tourism T1: contact details, next step, staff notes and invitation links.
-- Additive, on the T0 tourism tables only.

-- AlterTable
ALTER TABLE "tourism_case" ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "nextAction" TEXT,
ADD COLUMN     "nextActionDue" DATE,
ADD COLUMN     "urgent" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "tourism_case_note" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "authorUserId" TEXT,
    "body" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourism_case_note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tourism_invite_link" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "role" "TourismMemberRole" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "withdrawnAt" TIMESTAMP(3),
    "usedAt" TIMESTAMP(3),
    "usedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tourism_invite_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tourism_case_note_caseId_createdAt_idx" ON "tourism_case_note"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_case_note_authorUserId_idx" ON "tourism_case_note"("authorUserId");

-- CreateIndex
CREATE UNIQUE INDEX "tourism_invite_link_tokenHash_key" ON "tourism_invite_link"("tokenHash");

-- CreateIndex
CREATE INDEX "tourism_invite_link_caseId_createdAt_idx" ON "tourism_invite_link"("caseId", "createdAt");

-- CreateIndex
CREATE INDEX "tourism_invite_link_createdByUserId_idx" ON "tourism_invite_link"("createdByUserId");

-- CreateIndex
CREATE INDEX "tourism_invite_link_usedByUserId_idx" ON "tourism_invite_link"("usedByUserId");

-- AddForeignKey
ALTER TABLE "tourism_case_note" ADD CONSTRAINT "tourism_case_note_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_case_note" ADD CONSTRAINT "tourism_case_note_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_invite_link" ADD CONSTRAINT "tourism_invite_link_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "tourism_case"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_invite_link" ADD CONSTRAINT "tourism_invite_link_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tourism_invite_link" ADD CONSTRAINT "tourism_invite_link_usedByUserId_fkey" FOREIGN KEY ("usedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
