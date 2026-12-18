-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN "averageRating" DOUBLE PRECISION,
ADD COLUMN "reviewCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "clinic" ADD COLUMN "averageRating" DOUBLE PRECISION,
ADD COLUMN "reviewCount" INTEGER NOT NULL DEFAULT 0;

-- Backfill from visible patient reviews
UPDATE "doctor_profile" d
SET
  "averageRating" = agg.avg_rating,
  "reviewCount" = agg.cnt
FROM (
  SELECT
    "doctorProfileId",
    AVG("rating"::double precision) AS avg_rating,
    COUNT(*)::integer AS cnt
  FROM "doctor_review"
  WHERE "hidden" = false
  GROUP BY "doctorProfileId"
) agg
WHERE d.id = agg."doctorProfileId";

UPDATE "clinic" c
SET
  "averageRating" = agg.avg_rating,
  "reviewCount" = agg.cnt
FROM (
  SELECT
    "clinicId",
    AVG("rating"::double precision) AS avg_rating,
    COUNT(*)::integer AS cnt
  FROM "clinic_review"
  WHERE "hidden" = false
  GROUP BY "clinicId"
) agg
WHERE c.id = agg."clinicId";
