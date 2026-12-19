-- Phase 2: content and community. Public health Q&A with moderation, health
-- articles with editor approval, newsletter with double opt-in, and tags on
-- support tickets (guest article proposals are tagged "content").

-- CreateEnum
CREATE TYPE "HealthQuestionStatus" AS ENUM ('PENDING', 'APPROVED', 'ANSWERED', 'REJECTED');

-- CreateEnum
CREATE TYPE "HealthAnswerStatus" AS ENUM ('PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "HealthArticleStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'CHANGES_REQUESTED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "NewsletterStatus" AS ENUM ('PENDING', 'ACTIVE', 'UNSUBSCRIBED');

-- CreateEnum
CREATE TYPE "NewsletterIssueKind" AS ENUM ('DIGEST', 'PRODUCT_UPDATE');

-- CreateEnum
CREATE TYPE "NewsletterIssueStatus" AS ENUM ('QUEUED', 'SENDING', 'SENT', 'SKIPPED', 'CANCELLED');

-- AlterTable
ALTER TABLE "support_ticket" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "health_question" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "askerUserId" TEXT NOT NULL,
    "askerFirstName" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "forSelf" BOOLEAN NOT NULL DEFAULT true,
    "ageYears" INTEGER,
    "gender" TEXT NOT NULL DEFAULT 'undisclosed',
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "specialityId" TEXT NOT NULL,
    "concernId" TEXT,
    "status" "HealthQuestionStatus" NOT NULL DEFAULT 'PENDING',
    "emergencyFlag" BOOLEAN NOT NULL DEFAULT false,
    "rejectionReason" TEXT,
    "moderatedById" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_answer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "HealthAnswerStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_answer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_article" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "coverAlt" TEXT,
    "authorDoctorId" TEXT,
    "createdById" TEXT NOT NULL,
    "reviewerDoctorId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "specialityId" TEXT,
    "ageGroups" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "readingMinutes" INTEGER NOT NULL DEFAULT 1,
    "status" "HealthArticleStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewNote" TEXT,
    "submittedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "newsletter_subscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" "NewsletterStatus" NOT NULL DEFAULT 'PENDING',
    "digest" BOOLEAN NOT NULL DEFAULT true,
    "productUpdates" BOOLEAN NOT NULL DEFAULT false,
    "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmSentAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "unsubscribedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "newsletter_subscriber_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "newsletter_issue" (
    "id" TEXT NOT NULL,
    "kind" "NewsletterIssueKind" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT,
    "status" "NewsletterIssueStatus" NOT NULL DEFAULT 'QUEUED',
    "cursor" TEXT,
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "newsletter_issue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_question_slug_key" ON "health_question"("slug");

-- CreateIndex
CREATE INDEX "health_question_status_answeredAt_idx" ON "health_question"("status", "answeredAt");

-- CreateIndex
CREATE INDEX "health_question_specialityId_status_idx" ON "health_question"("specialityId", "status");

-- CreateIndex
CREATE INDEX "health_question_askerUserId_createdAt_idx" ON "health_question"("askerUserId", "createdAt");

-- CreateIndex
CREATE INDEX "health_answer_doctorProfileId_createdAt_idx" ON "health_answer"("doctorProfileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "health_answer_questionId_doctorProfileId_key" ON "health_answer"("questionId", "doctorProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "health_article_slug_key" ON "health_article"("slug");

-- CreateIndex
CREATE INDEX "health_article_status_publishedAt_idx" ON "health_article"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "health_article_authorDoctorId_status_idx" ON "health_article"("authorDoctorId", "status");

-- CreateIndex
CREATE INDEX "health_article_specialityId_status_idx" ON "health_article"("specialityId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "newsletter_subscriber_email_key" ON "newsletter_subscriber"("email");

-- CreateIndex
CREATE INDEX "newsletter_subscriber_status_digest_idx" ON "newsletter_subscriber"("status", "digest");

-- CreateIndex
CREATE INDEX "newsletter_subscriber_status_productUpdates_idx" ON "newsletter_subscriber"("status", "productUpdates");

-- CreateIndex
CREATE INDEX "newsletter_issue_status_createdAt_idx" ON "newsletter_issue"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "newsletter_issue_kind_periodKey_key" ON "newsletter_issue"("kind", "periodKey");

-- AddForeignKey
ALTER TABLE "health_question" ADD CONSTRAINT "health_question_askerUserId_fkey" FOREIGN KEY ("askerUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_question" ADD CONSTRAINT "health_question_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_question" ADD CONSTRAINT "health_question_concernId_fkey" FOREIGN KEY ("concernId") REFERENCES "health_concern"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_answer" ADD CONSTRAINT "health_answer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "health_question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_answer" ADD CONSTRAINT "health_answer_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_article" ADD CONSTRAINT "health_article_authorDoctorId_fkey" FOREIGN KEY ("authorDoctorId") REFERENCES "doctor_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_article" ADD CONSTRAINT "health_article_reviewerDoctorId_fkey" FOREIGN KEY ("reviewerDoctorId") REFERENCES "doctor_profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_article" ADD CONSTRAINT "health_article_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE SET NULL ON UPDATE CASCADE;
