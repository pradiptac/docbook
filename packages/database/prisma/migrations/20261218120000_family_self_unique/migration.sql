-- Deduplicate existing SELF rows (keep earliest per patient), then enforce uniqueness.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY "patientProfileId"
      ORDER BY "createdAt" ASC, id ASC
    ) AS rn
  FROM patient_family_member
  WHERE relationship = 'SELF'
)
DELETE FROM patient_family_member
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS "patient_family_member_self_unique"
ON patient_family_member ("patientProfileId")
WHERE relationship = 'SELF';
