-- Backups shown in Admin > Backups; rows are written by infrastructure/docker/backup.sh.
CREATE TABLE "backup_run" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "file" TEXT,
    "bytes" BIGINT,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_run_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "backup_run_kind_createdAt_idx" ON "backup_run"("kind", "createdAt");
