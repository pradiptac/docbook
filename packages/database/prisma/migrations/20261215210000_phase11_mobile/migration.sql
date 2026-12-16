-- Phase 11: Expo mobile (no new tables; bump schema phase).
ALTER TABLE "SchemaMeta" ALTER COLUMN "phase" SET DEFAULT '11';
UPDATE "SchemaMeta" SET "phase" = '11' WHERE "id" = 'singleton';
