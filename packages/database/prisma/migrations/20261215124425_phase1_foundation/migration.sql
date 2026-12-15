-- CreateTable
CREATE TABLE "SchemaMeta" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "phase" TEXT NOT NULL DEFAULT '1',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchemaMeta_pkey" PRIMARY KEY ("id")
);
