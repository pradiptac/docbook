-- The product name shown to people is DoctorX (docbook stays the code name).
-- Moves text that setup or the app wrote with the old name, and only where the
-- stored value is still exactly that text. Edited rows are left alone, and
-- running this again changes nothing.

-- Email templates from the seed.
UPDATE "notification_template"
SET "bodyText" = E'Hi {{patientName}},\n\nYour DoctorX appointment is confirmed.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nWhere: {{where}}\n\n— DoctorX',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'appointment_confirmed' AND "channel" = 'EMAIL' AND "bodyHtml" IS NULL
  AND "bodyText" = E'Hi {{patientName}},\n\nYour Docbook appointment is confirmed.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nWhere: {{where}}\n\n— Docbook';

UPDATE "notification_template"
SET "bodyText" = E'Hi {{patientName}},\n\nYour DoctorX appointment was cancelled.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nReason: {{reason}}\n\n— DoctorX',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'appointment_cancelled' AND "channel" = 'EMAIL' AND "bodyHtml" IS NULL
  AND "bodyText" = E'Hi {{patientName}},\n\nYour Docbook appointment was cancelled.\n\nDoctor: {{doctorName}}\nWhen: {{when}} (IST)\nReason: {{reason}}\n\n— Docbook';

-- SMS reminders are left alone: operators can block an SMS whose wording is not
-- the registered one. An admin edits them after the new wording is approved.

-- Search titles and descriptions from the seed.
UPDATE "seo_page" SET "title" = 'DoctorX', "updatedAt" = CURRENT_TIMESTAMP
WHERE "path" = '/' AND "title" = 'Docbook';

UPDATE "seo_page"
SET "description" = 'Search approved doctors and clinics on DoctorX.', "updatedAt" = CURRENT_TIMESTAMP
WHERE "path" = '/search' AND "description" = 'Search approved doctors and clinics on Docbook.';

UPDATE "cms_page" SET "seoTitle" = 'DoctorX', "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'frontpage' AND "seoTitle" = 'Docbook';

-- Description the app fills in when a CMS page is made without one, and its
-- copy in the search table.
UPDATE "seo_page" s
SET "description" = c."title" || ' — book care on DoctorX.', "updatedAt" = CURRENT_TIMESTAMP
FROM "cms_page" c
WHERE s."description" = c."title" || ' — book care on Docbook.';

UPDATE "cms_page"
SET "seoDescription" = "title" || ' — book care on DoctorX.', "updatedAt" = CURRENT_TIMESTAMP
WHERE "seoDescription" = "title" || ' — book care on Docbook.';

-- Platform name, only when it is exactly the old default.
UPDATE "system_setting" SET "value" = 'DoctorX', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'general.platform_name' AND "isSecret" = false AND "value" = 'Docbook';
