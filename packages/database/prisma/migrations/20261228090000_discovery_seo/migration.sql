-- Phase 1 (discovery and SEO): problem/body-area finder, richer doctor profile.

-- CreateEnum
CREATE TYPE "HealthConcernKind" AS ENUM ('PROBLEM', 'BODY_AREA');

-- AlterTable
ALTER TABLE "doctor_profile" ADD COLUMN     "memberships" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "health_concern" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hindiName" TEXT,
    "kind" "HealthConcernKind" NOT NULL DEFAULT 'PROBLEM',
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "icon" TEXT,
    "specialityId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_concern_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_education" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "startYear" INTEGER,
    "endYear" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "doctor_education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_experience" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "organisation" TEXT NOT NULL,
    "city" TEXT,
    "startYear" INTEGER NOT NULL,
    "endYear" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "doctor_experience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_award" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "awardedBy" TEXT,
    "year" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "doctor_award_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_profile_faq" (
    "id" TEXT NOT NULL,
    "doctorProfileId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "doctor_profile_faq_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "health_concern_slug_key" ON "health_concern"("slug");

-- CreateIndex
CREATE INDEX "health_concern_isActive_kind_sortOrder_idx" ON "health_concern"("isActive", "kind", "sortOrder");

-- CreateIndex
CREATE INDEX "health_concern_specialityId_idx" ON "health_concern"("specialityId");

-- CreateIndex
CREATE INDEX "doctor_education_doctorProfileId_idx" ON "doctor_education"("doctorProfileId");

-- CreateIndex
CREATE INDEX "doctor_experience_doctorProfileId_idx" ON "doctor_experience"("doctorProfileId");

-- CreateIndex
CREATE INDEX "doctor_award_doctorProfileId_idx" ON "doctor_award"("doctorProfileId");

-- CreateIndex
CREATE INDEX "doctor_profile_faq_doctorProfileId_idx" ON "doctor_profile_faq"("doctorProfileId");

-- AddForeignKey
ALTER TABLE "health_concern" ADD CONSTRAINT "health_concern_specialityId_fkey" FOREIGN KEY ("specialityId") REFERENCES "speciality"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_education" ADD CONSTRAINT "doctor_education_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_experience" ADD CONSTRAINT "doctor_experience_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_award" ADD CONSTRAINT "doctor_award_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctor_profile_faq" ADD CONSTRAINT "doctor_profile_faq_doctorProfileId_fkey" FOREIGN KEY ("doctorProfileId") REFERENCES "doctor_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed: starter problems and body areas (skipped when the speciality is missing).
INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_fever', 'fever', 'Fever', 'बुखार', 'PROBLEM'::"HealthConcernKind", ARRAY['fever', 'high temperature', 'viral fever', 'bukhar', 'bukhaar', 'taap', 'बुखार']::TEXT[], 'thermometer', s."id", 0, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'general-physician'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_cold_and_cough', 'cold-and-cough', 'Cold and cough', 'सर्दी-खांसी', 'PROBLEM'::"HealthConcernKind", ARRAY['cold', 'cough', 'flu', 'khansi', 'khaansi', 'zukam', 'jukam', 'sardi', 'sardi khansi', 'खांसी', 'जुकाम', 'सर्दी']::TEXT[], 'thermometer', s."id", 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'general-physician'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_tooth_pain', 'tooth-pain', 'Tooth pain', 'दांत दर्द', 'PROBLEM'::"HealthConcernKind", ARRAY['tooth pain', 'toothache', 'tooth ache', 'teeth pain', 'tooth', 'cavity', 'daant dard', 'dant dard', 'daat dard', 'daant', 'dant', 'दांत दर्द', 'दांत']::TEXT[], 'smile', s."id", 2, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dentistry'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_headache', 'headache', 'Headache and migraine', 'सिरदर्द', 'PROBLEM'::"HealthConcernKind", ARRAY['headache', 'head ache', 'migraine', 'sar dard', 'sir dard', 'sardard', 'sirdard', 'सिरदर्द', 'सिर दर्द']::TEXT[], 'brain', s."id", 3, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'neurology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_stomach_pain', 'stomach-pain', 'Stomach pain and acidity', 'पेट दर्द और एसिडिटी', 'PROBLEM'::"HealthConcernKind", ARRAY['stomach pain', 'stomach ache', 'acidity', 'gas', 'bloating', 'pet dard', 'pet me dard', 'pet mein dard', 'pait dard', 'पेट दर्द', 'एसिडिटी']::TEXT[], 'activity', s."id", 4, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'gastroenterology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_back_pain', 'back-pain', 'Back pain', 'कमर दर्द', 'PROBLEM'::"HealthConcernKind", ARRAY['back pain', 'backache', 'lower back pain', 'neck pain', 'kamar dard', 'peeth dard', 'gardan dard', 'कमर दर्द', 'पीठ दर्द']::TEXT[], 'bone', s."id", 5, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'orthopedics'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_joint_pain', 'joint-pain', 'Joint and knee pain', 'जोड़ों का दर्द', 'PROBLEM'::"HealthConcernKind", ARRAY['joint pain', 'knee pain', 'arthritis', 'shoulder pain', 'ghutno ka dard', 'ghutne me dard', 'ghutna dard', 'jodo ka dard', 'jodon ka dard', 'जोड़ों का दर्द', 'घुटने का दर्द']::TEXT[], 'bone', s."id", 6, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'orthopedics'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_skin_rash', 'skin-rash', 'Rash and itching', 'दाने और खुजली', 'PROBLEM'::"HealthConcernKind", ARRAY['rash', 'itching', 'itchy skin', 'eczema', 'ringworm', 'allergy rash', 'khujli', 'kharish', 'daad', 'खुजली', 'दाद']::TEXT[], 'sparkles', s."id", 7, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dermatology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_acne', 'acne', 'Acne and pimples', 'मुंहासे', 'PROBLEM'::"HealthConcernKind", ARRAY['acne', 'pimples', 'pimple', 'muhase', 'munhase', 'muhase ka ilaj', 'मुंहासे']::TEXT[], 'sparkles', s."id", 8, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dermatology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_hair_fall', 'hair-fall', 'Hair fall', 'बाल झड़ना', 'PROBLEM'::"HealthConcernKind", ARRAY['hair fall', 'hair loss', 'dandruff', 'baldness', 'baal jhadna', 'baal girna', 'bal girna', 'baal jhad rahe', 'बाल झड़ना']::TEXT[], 'sparkles', s."id", 9, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dermatology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_period_problems', 'period-problems', 'Period problems', 'माहवारी की समस्या', 'PROBLEM'::"HealthConcernKind", ARRAY['irregular periods', 'period pain', 'periods', 'pcos', 'pcod', 'white discharge', 'mahwari', 'mahavari', 'masik dharm', 'माहवारी', 'मासिक धर्म']::TEXT[], 'flower', s."id", 10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'gynecology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_pregnancy', 'pregnancy', 'Pregnancy care', 'गर्भावस्था', 'PROBLEM'::"HealthConcernKind", ARRAY['pregnancy', 'pregnant', 'prenatal', 'antenatal', 'garbh', 'garbhavastha', 'गर्भावस्था', 'गर्भ']::TEXT[], 'heart', s."id", 11, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'obstetrics'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_child_fever', 'child-fever', 'Child fever and vaccines', 'बच्चे का बुखार और टीके', 'PROBLEM'::"HealthConcernKind", ARRAY['child fever', 'baby fever', 'vaccination', 'vaccine', 'bachche ko bukhar', 'bacche ko bukhar', 'bachon ka bukhar', 'teeka', 'tika', 'टीका']::TEXT[], 'baby', s."id", 12, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'pediatrics'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_stress_and_sleep', 'stress-and-sleep', 'Stress, anxiety and sleep', 'तनाव, घबराहट और नींद', 'PROBLEM'::"HealthConcernKind", ARRAY['anxiety', 'stress', 'depression', 'insomnia', 'panic', 'tension', 'ghabrahat', 'neend nahi', 'neend na aana', 'udasi', 'तनाव', 'घबराहट', 'नींद']::TEXT[], 'brain', s."id", 13, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'psychiatry'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_diabetes', 'diabetes', 'Diabetes and high sugar', 'शुगर (मधुमेह)', 'PROBLEM'::"HealthConcernKind", ARRAY['diabetes', 'high sugar', 'blood sugar', 'sugar', 'madhumeh', 'sugar ki bimari', 'शुगर', 'मधुमेह']::TEXT[], 'pill', s."id", 14, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'diabetology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_high_bp', 'high-bp', 'High BP and chest pain', 'हाई बीपी और सीने में दर्द', 'PROBLEM'::"HealthConcernKind", ARRAY['high bp', 'blood pressure', 'bp', 'hypertension', 'chest pain', 'palpitations', 'seene me dard', 'seene mein dard', 'dhadkan', 'सीने में दर्द', 'बीपी']::TEXT[], 'heart', s."id", 15, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'cardiology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_breathlessness', 'breathlessness', 'Breathlessness and asthma', 'सांस फूलना और दमा', 'PROBLEM'::"HealthConcernKind", ARRAY['breathlessness', 'shortness of breath', 'asthma', 'wheezing', 'saans phoolna', 'sans fulna', 'saans', 'dama', 'दमा', 'सांस']::TEXT[], 'activity', s."id", 16, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'pulmonology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_urine_burning', 'urine-burning', 'Urine burning and stones', 'पेशाब में जलन और पथरी', 'PROBLEM'::"HealthConcernKind", ARRAY['burning urine', 'urine infection', 'uti', 'kidney stone', 'pathri', 'peshab me jalan', 'peshab mein jalan', 'peshab', 'पथरी', 'पेशाब में जलन']::TEXT[], 'activity', s."id", 17, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'urology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_thyroid', 'thyroid', 'Thyroid', 'थायरॉइड', 'PROBLEM'::"HealthConcernKind", ARRAY['thyroid', 'hypothyroid', 'hyperthyroid', 'hormone', 'thyroid ki problem', 'थायरॉइड']::TEXT[], 'pill', s."id", 18, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'endocrinology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_weight_and_diet', 'weight-and-diet', 'Weight and diet', 'वज़न और आहार', 'PROBLEM'::"HealthConcernKind", ARRAY['weight loss', 'obesity', 'diet plan', 'diet', 'motapa', 'vajan kam', 'wajan kam', 'वजन', 'मोटापा']::TEXT[], 'heart', s."id", 19, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dietetics-nutrition'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_teeth_and_gums', 'teeth-and-gums', 'Teeth and gums', 'दांत और मसूड़े', 'BODY_AREA'::"HealthConcernKind", ARRAY['teeth', 'gums', 'bleeding gums', 'masude', 'masoode', 'मसूड़े']::TEXT[], 'smile', s."id", 20, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dentistry'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_eyes', 'eyes', 'Eyes', 'आंखें', 'BODY_AREA'::"HealthConcernKind", ARRAY['eye', 'eyes', 'eye pain', 'red eye', 'blurred vision', 'aankh', 'ankh', 'aankh me dard', 'aankhon', 'आंख', 'आंखें']::TEXT[], 'eye', s."id", 21, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'ophthalmology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_ear_nose_throat', 'ear-nose-throat', 'Ear, nose and throat', 'कान, नाक और गला', 'BODY_AREA'::"HealthConcernKind", ARRAY['ear pain', 'ear', 'sore throat', 'throat pain', 'sinus', 'tonsils', 'kaan', 'kaan dard', 'gala kharab', 'gale me dard', 'naak', 'कान', 'गला', 'नाक']::TEXT[], 'ear', s."id", 22, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'ent'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_skin_and_hair', 'skin-and-hair', 'Skin and hair', 'त्वचा और बाल', 'BODY_AREA'::"HealthConcernKind", ARRAY['skin', 'hair', 'nails', 'twacha', 'chamdi', 'त्वचा']::TEXT[], 'sparkles', s."id", 23, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'dermatology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_heart', 'heart', 'Heart', 'दिल', 'BODY_AREA'::"HealthConcernKind", ARRAY['heart', 'heart problem', 'dil', 'dil ki bimari', 'दिल']::TEXT[], 'heart', s."id", 24, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'cardiology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_lungs_and_chest', 'lungs-and-chest', 'Lungs and chest', 'फेफड़े और छाती', 'BODY_AREA'::"HealthConcernKind", ARRAY['lungs', 'lung', 'chest', 'phephde', 'fefde', 'chhati', 'फेफड़े']::TEXT[], 'activity', s."id", 25, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'pulmonology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_stomach_and_digestion', 'stomach-and-digestion', 'Stomach and digestion', 'पेट और पाचन', 'BODY_AREA'::"HealthConcernKind", ARRAY['stomach', 'digestion', 'liver', 'constipation', 'loose motion', 'kabz', 'dast', 'pet', 'कब्ज', 'दस्त', 'पेट']::TEXT[], 'activity', s."id", 26, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'gastroenterology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_bones_and_joints', 'bones-and-joints', 'Bones and joints', 'हड्डियां और जोड़', 'BODY_AREA'::"HealthConcernKind", ARRAY['bones', 'bone', 'fracture', 'sprain', 'haddi', 'haddi tootna', 'हड्डी']::TEXT[], 'bone', s."id", 27, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'orthopedics'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_brain_and_nerves', 'brain-and-nerves', 'Brain and nerves', 'दिमाग और नसें', 'BODY_AREA'::"HealthConcernKind", ARRAY['brain', 'nerves', 'numbness', 'seizure', 'fits', 'dizziness', 'mirgi', 'chakkar', 'चक्कर', 'मिर्गी']::TEXT[], 'brain', s."id", 28, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'neurology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_kidneys', 'kidneys', 'Kidneys', 'किडनी', 'BODY_AREA'::"HealthConcernKind", ARRAY['kidney', 'kidneys', 'dialysis', 'gurda', 'gurde', 'किडनी', 'गुर्दा']::TEXT[], 'activity', s."id", 29, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'nephrology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_womens_health', 'womens-health', 'Women''s health', 'महिला स्वास्थ्य', 'BODY_AREA'::"HealthConcernKind", ARRAY['womens health', 'women''s health', 'women health', 'gynae', 'mahila rog', 'महिला']::TEXT[], 'flower', s."id", 30, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'gynecology'
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_concern" ("id", "slug", "name", "hindiName", "kind", "keywords", "icon", "specialityId", "sortOrder", "isActive", "createdAt", "updatedAt")
SELECT 'hc_child_health', 'child-health', 'Child health', 'बच्चों का स्वास्थ्य', 'BODY_AREA'::"HealthConcernKind", ARRAY['child', 'children', 'kids', 'baby', 'newborn', 'bachche', 'bachcha', 'bacche', 'बच्चे', 'बच्चा']::TEXT[], 'baby', s."id", 31, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "speciality" s WHERE s."slug" = 'pediatrics'
ON CONFLICT ("slug") DO NOTHING;
