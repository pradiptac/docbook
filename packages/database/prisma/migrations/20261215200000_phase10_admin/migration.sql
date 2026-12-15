-- Phase 10: Super Admin panel (no new tables; bump schema phase).
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '10';
UPDATE "SchemaMeta" SET "phase" = '10' WHERE "id" = 'singleton';
