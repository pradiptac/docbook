import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { formatIstDate } from "../utils/date-format";
import { istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Plan G2: health risk and mood checks. The Indian Diabetes Risk Score
 * (Mohan et al.), PHQ-9 (mood) and GAD-7 (worry), plus a BP and weight check
 * from readings already logged. Results are private unless the patient shares
 * them; shared ones appear in the doctor's pre-visit brief. These are
 * screening checks, not a diagnosis.
 */

const DAY = 86_400_000;

export type CheckKind = "idrs" | "phq9" | "gad7";
export const CHECK_KINDS: CheckKind[] = ["idrs", "phq9", "gad7"];

/** Tele-MANAS, the free 24-hour national mental health helpline. */
export const HELPLINE = {
  name: "Tele-MANAS",
  short: "14416",
  long: "1-800-891-4416",
};

type L = { en: string; hi: string };
type Option = L & { points: number };
type Question = L & { options: Option[]; key: string };

const FREQ: Option[] = [
  { en: "Not at all", hi: "बिल्कुल नहीं", points: 0 },
  { en: "Several days", hi: "कुछ दिन", points: 1 },
  { en: "More than half the days", hi: "आधे से ज़्यादा दिन", points: 2 },
  { en: "Nearly every day", hi: "लगभग हर दिन", points: 3 },
];

const freq = (key: string, en: string, hi: string): Question => ({
  key,
  en,
  hi,
  options: FREQ,
});

export const CHECKS: Record<
  CheckKind,
  { title: L; intro: L; questions: Question[]; minutes: number }
> = {
  idrs: {
    title: { en: "Diabetes risk", hi: "डायबिटीज़ का ख़तरा" },
    intro: {
      en: "Four questions from the Indian Diabetes Risk Score.",
      hi: "इंडियन डायबिटीज़ रिस्क स्कोर के चार सवाल।",
    },
    minutes: 1,
    questions: [
      {
        key: "age",
        en: "Your age",
        hi: "आपकी उम्र",
        options: [
          { en: "Under 35", hi: "35 से कम", points: 0 },
          { en: "35 to 49", hi: "35 से 49", points: 20 },
          { en: "50 or older", hi: "50 या ज़्यादा", points: 30 },
        ],
      },
      {
        // Labels depend on sex: see waistOptions().
        key: "waist",
        en: "Waist, measured around the navel",
        hi: "कमर, नाभि के पास से नापी हुई",
        options: [
          { en: "Small", hi: "कम", points: 0 },
          { en: "Medium", hi: "मध्यम", points: 10 },
          { en: "Large", hi: "ज़्यादा", points: 20 },
        ],
      },
      {
        key: "activity",
        en: "Physical activity",
        hi: "शारीरिक मेहनत",
        options: [
          {
            en: "Regular hard exercise or heavy physical work",
            hi: "रोज़ तेज़ कसरत या भारी मेहनत का काम",
            points: 0,
          },
          {
            en: "Regular moderate exercise or physical work",
            hi: "रोज़ मध्यम कसरत या मेहनत का काम",
            points: 10,
          },
          {
            en: "Light exercise or light physical work",
            hi: "हल्की कसरत या हल्का काम",
            points: 20,
          },
          {
            en: "No exercise, mostly sitting",
            hi: "कसरत नहीं, ज़्यादातर बैठे रहना",
            points: 30,
          },
        ],
      },
      {
        key: "family",
        en: "Parents with diabetes",
        hi: "माता-पिता में डायबिटीज़",
        options: [
          { en: "Neither parent", hi: "किसी को नहीं", points: 0 },
          { en: "One parent", hi: "एक को", points: 10 },
          { en: "Both parents", hi: "दोनों को", points: 20 },
        ],
      },
    ],
  },
  phq9: {
    title: { en: "Mood check", hi: "मन की जाँच" },
    intro: {
      en: "Over the last 2 weeks, how often have you been bothered by these? (PHQ-9)",
      hi: "पिछले 2 हफ़्तों में, इन बातों ने आपको कितनी बार परेशान किया? (PHQ-9)",
    },
    minutes: 2,
    questions: [
      freq(
        "interest",
        "Little interest or pleasure in doing things",
        "काम करने में कम दिलचस्पी या ख़ुशी",
      ),
      freq(
        "down",
        "Feeling down, depressed or hopeless",
        "उदास, निराश या मायूस महसूस करना",
      ),
      freq(
        "sleep",
        "Trouble falling or staying asleep, or sleeping too much",
        "नींद आने या सोते रहने में परेशानी, या बहुत ज़्यादा सोना",
      ),
      freq(
        "tired",
        "Feeling tired or having little energy",
        "थकान या कम ताक़त महसूस करना",
      ),
      freq(
        "appetite",
        "Poor appetite or overeating",
        "भूख कम लगना या ज़रूरत से ज़्यादा खाना",
      ),
      freq(
        "failure",
        "Feeling bad about yourself, or that you are a failure or have let yourself or your family down",
        "अपने बारे में बुरा लगना, या यह लगना कि आप नाकाम हैं या आपने ख़ुद को या परिवार को निराश किया है",
      ),
      freq(
        "focus",
        "Trouble concentrating on things, such as reading the newspaper or watching television",
        "ध्यान लगाने में परेशानी, जैसे अख़बार पढ़ते या टीवी देखते समय",
      ),
      freq(
        "slow",
        "Moving or speaking so slowly that other people could have noticed, or being so restless that you move around a lot more than usual",
        "इतना धीरे चलना या बोलना कि दूसरों का ध्यान जाए, या इतनी बेचैनी कि आप आम से बहुत ज़्यादा इधर-उधर घूमें",
      ),
      freq(
        "harm",
        "Thoughts that you would be better off dead, or of hurting yourself in some way",
        "यह ख़याल कि मर जाना बेहतर होगा, या किसी तरह ख़ुद को नुकसान पहुँचाने के ख़याल",
      ),
    ],
  },
  gad7: {
    title: { en: "Worry check", hi: "चिंता की जाँच" },
    intro: {
      en: "Over the last 2 weeks, how often have you been bothered by these? (GAD-7)",
      hi: "पिछले 2 हफ़्तों में, इन बातों ने आपको कितनी बार परेशान किया? (GAD-7)",
    },
    minutes: 2,
    questions: [
      freq(
        "nervous",
        "Feeling nervous, anxious or on edge",
        "घबराहट, चिंता या बेचैनी महसूस करना",
      ),
      freq(
        "control",
        "Not being able to stop or control worrying",
        "चिंता को रोक या काबू न कर पाना",
      ),
      freq(
        "many",
        "Worrying too much about different things",
        "अलग-अलग बातों को लेकर बहुत ज़्यादा चिंता करना",
      ),
      freq("relax", "Trouble relaxing", "आराम करने में परेशानी"),
      freq(
        "restless",
        "Being so restless that it is hard to sit still",
        "इतनी बेचैनी कि एक जगह बैठना मुश्किल हो",
      ),
      freq(
        "irritable",
        "Becoming easily annoyed or irritable",
        "जल्दी चिढ़ जाना या ग़ुस्सा आना",
      ),
      freq(
        "afraid",
        "Feeling afraid, as if something awful might happen",
        "डर लगना, जैसे कुछ बहुत बुरा होने वाला है",
      ),
    ],
  },
};

/** Waist bands differ for women and men (IDRS cut-offs, with inches). */
export function waistOptions(sex: string | null | undefined): Option[] {
  const male = sex === "male";
  const [a, b] = male ? [90, 100] : [80, 90];
  const inch = (cm: number) => Math.round((cm / 2.54) * 2) / 2;
  return [
    {
      en: `Under ${a} cm (${inch(a)} in)`,
      hi: `${a} सेमी (${inch(a)} इंच) से कम`,
      points: 0,
    },
    { en: `${a} to ${b - 1} cm`, hi: `${a} से ${b - 1} सेमी`, points: 10 },
    {
      en: `${b} cm (${inch(b)} in) or more`,
      hi: `${b} सेमी (${inch(b)} इंच) या ज़्यादा`,
      points: 20,
    },
  ];
}

export type CheckLevel =
  | "low"
  | "medium"
  | "high"
  | "minimal"
  | "mild"
  | "moderate"
  | "modsevere"
  | "severe";

/** Pure: total points and level. Throws on answers that don't fit the questions. */
export function scoreCheck(
  kind: CheckKind,
  answers: number[],
): { score: number; level: CheckLevel; selfHarm: boolean } {
  const qs = CHECKS[kind].questions;
  if (answers.length !== qs.length) throw new Error("answers");
  let score = 0;
  answers.forEach((a, i) => {
    const opt = qs[i]!.options[a];
    if (!Number.isInteger(a) || !opt) throw new Error("answers");
    score += opt.points;
  });
  if (kind === "idrs")
    return {
      score,
      level: score >= 60 ? "high" : score >= 30 ? "medium" : "low",
      selfHarm: false,
    };
  const selfHarm = kind === "phq9" && (answers[8] ?? 0) > 0;
  if (kind === "phq9")
    return {
      score,
      selfHarm,
      level:
        score >= 20
          ? "severe"
          : score >= 15
            ? "modsevere"
            : score >= 10
              ? "moderate"
              : score >= 5
                ? "mild"
                : "minimal",
    };
  return {
    score,
    selfHarm,
    level:
      score >= 15
        ? "severe"
        : score >= 10
          ? "moderate"
          : score >= 5
            ? "mild"
            : "minimal",
  };
}

/** Pure: how serious a level is, 0 (fine) to 3 (act soon). */
export function levelTone(level: string): 0 | 1 | 2 | 3 {
  if (level === "low" || level === "minimal") return 0;
  if (level === "medium" || level === "mild") return 1;
  if (level === "moderate") return 2;
  return 3;
}

const LEVEL_NAME: Record<CheckLevel, L> = {
  low: { en: "Low risk", hi: "कम ख़तरा" },
  medium: { en: "Medium risk", hi: "मध्यम ख़तरा" },
  high: { en: "High risk", hi: "ज़्यादा ख़तरा" },
  minimal: { en: "Few or no signs", hi: "बहुत कम या कोई लक्षण नहीं" },
  mild: { en: "Mild", hi: "हल्का" },
  moderate: { en: "Moderate", hi: "मध्यम" },
  modsevere: { en: "Moderately severe", hi: "काफ़ी ज़्यादा" },
  severe: { en: "Severe", hi: "गंभीर" },
};

/** Pure: plain next steps for a result. */
export function checkAdvice(
  kind: CheckKind,
  level: CheckLevel,
): L & { href: string | null } {
  if (kind === "idrs") {
    if (level === "low")
      return {
        en: "Your risk is low. Keep active, go easy on sugar and fried food, and check again next year.",
        hi: "आपका ख़तरा कम है। सक्रिय रहें, चीनी और तली चीज़ें कम खाएँ, और अगले साल फिर जाँचें।",
        href: null,
      };
    if (level === "medium")
      return {
        en: "Your risk is medium. A fasting sugar or HbA1c test this year is a good idea, and 30 minutes of walking most days lowers the risk.",
        hi: "आपका ख़तरा मध्यम है। इस साल फ़ास्टिंग शुगर या HbA1c टेस्ट करवा लें, और ज़्यादातर दिन 30 मिनट चलने से ख़तरा घटता है।",
        href: "/lab-tests",
      };
    return {
      en: "Your risk is high. Please get a fasting sugar or HbA1c test soon and show the result to a doctor. Many people with diabetes feel well at first.",
      hi: "आपका ख़तरा ज़्यादा है। जल्दी फ़ास्टिंग शुगर या HbA1c टेस्ट करवाएँ और रिपोर्ट डॉक्टर को दिखाएँ। डायबिटीज़ में शुरू में अक्सर कोई तकलीफ़ नहीं होती।",
      href: "/lab-tests",
    };
  }
  const what =
    kind === "phq9"
      ? { en: "low mood", hi: "उदासी" }
      : { en: "worry", hi: "चिंता" };
  if (level === "minimal")
    return {
      en: "You seem to be doing all right. If things change, you can take this again any time.",
      hi: "आप ठीक लग रहे हैं। अगर कुछ बदले, तो यह जाँच कभी भी फिर से कर सकते हैं।",
      href: null,
    };
  if (level === "mild")
    return {
      en: `Some signs of ${what.en}. Regular sleep, daylight, a daily walk and talking with someone you trust often help. Check again in 2 weeks.`,
      hi: `${what.hi} के कुछ लक्षण हैं। समय पर नींद, धूप, रोज़ टहलना और किसी भरोसेमंद से बात करना अक्सर मदद करता है। 2 हफ़्ते बाद फिर जाँचें।`,
      href: null,
    };
  if (level === "moderate")
    return {
      en: `It may help to talk to a doctor about ${what.en}. This is common and it can be treated. You can share this result with your doctor below.`,
      hi: `${what.hi} के बारे में डॉक्टर से बात करना मददगार हो सकता है। यह आम है और इसका इलाज होता है। नीचे यह नतीजा अपने डॉक्टर के साथ साझा कर सकते हैं।`,
      href: "/search?q=psychiatry",
    };
  return {
    en: `Please talk to a doctor soon about ${what.en}. You don't have to manage this alone. ${HELPLINE.name} (${HELPLINE.short}) is free and open 24 hours.`,
    hi: `${what.hi} के बारे में जल्दी डॉक्टर से बात करें। आपको यह अकेले नहीं सहना है। ${HELPLINE.name} (${HELPLINE.short}) मुफ़्त है और 24 घंटे खुला है।`,
    href: "/search?q=psychiatry",
  };
}

/** Added to any result where PHQ-9 question 9 was answered above "not at all". */
const SELF_HARM_NOTE: L = {
  en: `Because you mentioned thoughts of hurting yourself, please talk to a doctor or someone you trust soon, or call ${HELPLINE.name} on ${HELPLINE.short}.`,
  hi: `आपने ख़ुद को नुकसान पहुँचाने के ख़यालों के बारे में बताया है, इसलिए जल्दी किसी डॉक्टर या भरोसेमंद व्यक्ति से बात करें, या ${HELPLINE.name} को ${HELPLINE.short} पर कॉल करें।`,
};

const remindAfter = (kind: CheckKind, level: CheckLevel) =>
  kind === "idrs"
    ? level === "low"
      ? 365
      : 180
    : level === "minimal"
      ? 30
      : 14;

const pick = (l: L, lang: string) => (lang === "hi" ? l.hi : l.en);

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

async function selfProfile(db: PrismaClient, userId: string) {
  return db.patientHealthProfile.findUnique({
    where: { subjectKey: `${userId}:self` },
    select: { sex: true, dateOfBirth: true, heightCm: true },
  });
}

function ageBand(dob: Date | null | undefined, today: string): number | null {
  if (!dob) return null;
  const d = dob.toISOString().slice(0, 10);
  let age = Number(today.slice(0, 4)) - Number(d.slice(0, 4));
  if (today.slice(5) < d.slice(5)) age--;
  return age < 35 ? 0 : age < 50 ? 1 : 2;
}

export type CheckResultView = {
  id: string;
  kind: CheckKind;
  score: number;
  max: number;
  level: CheckLevel;
  levelName: string;
  tone: 0 | 1 | 2 | 3;
  advice: string;
  href: string | null;
  selfHarm: boolean;
  shared: boolean;
  date: string;
  dueAgain: string | null;
};

const maxOf = (kind: CheckKind) =>
  CHECKS[kind].questions.reduce(
    (s, q) => s + Math.max(...q.options.map((o) => o.points)),
    0,
  );

function resultView(
  r: {
    id: string;
    kind: string;
    score: number;
    level: string;
    selfHarm: boolean;
    shared: boolean;
    createdAt: Date;
    remindAt: Date | null;
  },
  lang: string,
): CheckResultView {
  const kind = r.kind as CheckKind;
  const level = r.level as CheckLevel;
  const a = checkAdvice(kind, level);
  return {
    id: r.id,
    kind,
    score: r.score,
    max: maxOf(kind),
    level,
    levelName: pick(LEVEL_NAME[level], lang),
    tone: levelTone(level),
    advice:
      r.selfHarm && levelTone(level) < 3
        ? `${pick(a, lang)} ${pick(SELF_HARM_NOTE, lang)}`
        : pick(a, lang),
    href: r.selfHarm ? "/search?q=psychiatry" : a.href,
    selfHarm: r.selfHarm,
    shared: r.shared,
    date: istDateString(r.createdAt),
    dueAgain: r.remindAt ? istDateString(r.remindAt) : null,
  };
}

// ---------- BP and weight from logged readings ----------

export type BpLevel = "low" | "normal" | "raised" | "high" | "veryHigh";
export type BmiLevel = "under" | "healthy" | "over" | "obese";

/** Pure: BP band (Indian guidance: 140/90 and above is high). */
export function bpLevel(sys: number, dia: number): BpLevel {
  if (sys >= 180 || dia >= 120) return "veryHigh";
  if (sys >= 140 || dia >= 90) return "high";
  if (sys >= 120 || dia >= 80) return "raised";
  if (sys < 90 || dia < 60) return "low";
  return "normal";
}

/** Pure: BMI with the Asian Indian cut-offs (23 overweight, 25 obese). */
export function bmiLevel(bmi: number): BmiLevel {
  if (bmi < 18.5) return "under";
  if (bmi < 23) return "healthy";
  if (bmi < 25) return "over";
  return "obese";
}

const BP_TEXT: Record<BpLevel, L & { name: L; tone: 0 | 1 | 2 | 3 }> = {
  low: {
    name: { en: "On the low side", hi: "थोड़ा कम" },
    tone: 1,
    en: "Your BP is on the low side. If you feel dizzy or faint, talk to a doctor.",
    hi: "आपका BP थोड़ा कम है। अगर चक्कर या बेहोशी जैसा लगे, तो डॉक्टर से बात करें।",
  },
  normal: {
    name: { en: "Normal", hi: "सामान्य" },
    tone: 0,
    en: "Your BP is in the normal range. Keep checking now and then.",
    hi: "आपका BP सामान्य है। बीच-बीच में जाँचते रहें।",
  },
  raised: {
    name: { en: "A little high", hi: "थोड़ा ज़्यादा" },
    tone: 1,
    en: "Your BP is a little high. Less salt, a daily walk and enough sleep help. Keep checking.",
    hi: "आपका BP थोड़ा ज़्यादा है। कम नमक, रोज़ टहलना और पूरी नींद मदद करते हैं। जाँचते रहें।",
  },
  high: {
    name: { en: "High", hi: "ज़्यादा" },
    tone: 2,
    en: "Your BP is above the usual target of 140/90. Please show these readings to a doctor.",
    hi: "आपका BP 140/90 के सामान्य लक्ष्य से ज़्यादा है। ये रीडिंग डॉक्टर को दिखाएँ।",
  },
  veryHigh: {
    name: { en: "Very high", hi: "बहुत ज़्यादा" },
    tone: 3,
    en: "Your BP is very high. See a doctor today. If you have chest pain, breathlessness, weakness or a severe headache, call 112.",
    hi: "आपका BP बहुत ज़्यादा है। आज ही डॉक्टर को दिखाएँ। सीने में दर्द, साँस फूलना, कमज़ोरी या तेज़ सिरदर्द हो तो 112 पर कॉल करें।",
  },
};

const BMI_TEXT: Record<BmiLevel, L & { name: L; tone: 0 | 1 | 2 | 3 }> = {
  under: {
    name: { en: "Underweight", hi: "कम वज़न" },
    tone: 1,
    en: "Your weight is below the healthy range. Regular meals with protein help; a doctor can check if anything else is going on.",
    hi: "आपका वज़न सेहतमंद दायरे से कम है। प्रोटीन वाला नियमित खाना मदद करता है; डॉक्टर से भी जाँच करवा सकते हैं।",
  },
  healthy: {
    name: { en: "Healthy weight", hi: "सेहतमंद वज़न" },
    tone: 0,
    en: "Your weight is in the healthy range for your height.",
    hi: "आपकी लंबाई के हिसाब से वज़न सेहतमंद है।",
  },
  over: {
    name: { en: "Overweight", hi: "ज़्यादा वज़न" },
    tone: 1,
    en: "Your weight is a little above the healthy range for Indian adults. Small changes, like a daily walk and smaller rice or roti portions, help.",
    hi: "भारतीय वयस्कों के लिए आपका वज़न सेहतमंद दायरे से थोड़ा ज़्यादा है। रोज़ टहलना और चावल-रोटी थोड़ी कम करना मदद करता है।",
  },
  obese: {
    name: { en: "Obese range", hi: "मोटापे का दायरा" },
    tone: 2,
    en: "Your weight is in the obese range for Indian adults, which raises the risk of diabetes and high BP. A doctor or dietitian can help you plan.",
    hi: "भारतीय वयस्कों के लिए आपका वज़न मोटापे के दायरे में है, जिससे डायबिटीज़ और BP का ख़तरा बढ़ता है। डॉक्टर या डाइटीशियन योजना बनाने में मदद कर सकते हैं।",
  },
};

async function bodyCheck(
  db: PrismaClient,
  userId: string,
  heightCm: number | null,
  lang: string,
  now: Date,
) {
  const [bps, weight] = await Promise.all([
    db.vitalReading.findMany({
      where: {
        ownerUserId: userId,
        familyMemberId: null,
        type: "bp",
        takenAt: { gte: new Date(now.getTime() - 30 * DAY) },
      },
      orderBy: { takenAt: "desc" },
      take: 7,
      select: { value: true, value2: true, takenAt: true },
    }),
    db.vitalReading.findFirst({
      where: {
        ownerUserId: userId,
        familyMemberId: null,
        type: "weight",
        takenAt: { gte: new Date(now.getTime() - 180 * DAY) },
      },
      orderBy: { takenAt: "desc" },
      select: { value: true, takenAt: true },
    }),
  ]);
  const withDia = bps.filter((b) => b.value2 != null);
  let bp = null;
  if (withDia.length) {
    const sys = Math.round(
      withDia.reduce((s, b) => s + b.value, 0) / withDia.length,
    );
    const dia = Math.round(
      withDia.reduce((s, b) => s + (b.value2 ?? 0), 0) / withDia.length,
    );
    // The latest reading alone decides "very high": an average can hide it.
    const latest = withDia[0]!;
    const lvl =
      bpLevel(latest.value, latest.value2!) === "veryHigh"
        ? "veryHigh"
        : bpLevel(sys, dia);
    const t = BP_TEXT[lvl];
    bp = {
      sys,
      dia,
      readings: withDia.length,
      latest: {
        sys: latest.value,
        dia: latest.value2!,
        date: istDateString(latest.takenAt),
      },
      level: lvl,
      levelName: pick(t.name, lang),
      tone: t.tone,
      advice: pick(t, lang),
    };
  }
  let bmi = null;
  if (weight && heightCm) {
    const v = Math.round((weight.value / (heightCm / 100) ** 2) * 10) / 10;
    const lvl = bmiLevel(v);
    const t = BMI_TEXT[lvl];
    bmi = {
      value: v,
      level: lvl,
      levelName: pick(t.name, lang),
      tone: t.tone,
      advice: pick(t, lang),
    };
  }
  return {
    bp,
    weight: weight
      ? { kg: weight.value, date: istDateString(weight.takenAt) }
      : null,
    heightCm,
    bmi,
  };
}

// ---------- Patient API ----------

/** Everything the Health checks page needs: questions, latest results, history and the BP and weight check. */
export async function myHealthChecks(
  db: PrismaClient,
  userId: string,
  lang = "en",
  now = new Date(),
) {
  const hi = lang === "hi" ? "hi" : "en";
  const today = istDateString(now);
  const profile = await selfProfile(db, userId);
  const rows = await db.healthCheck.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  const checks = CHECK_KINDS.map((kind) => {
    const def = CHECKS[kind];
    const mine = rows.filter((r) => r.kind === kind);
    const latest = mine[0] ? resultView(mine[0], hi) : null;
    return {
      kind,
      title: pick(def.title, hi),
      intro: pick(def.intro, hi),
      minutes: def.minutes,
      questions: def.questions.map((q) => ({
        key: q.key,
        text: pick(q, hi),
        options: (q.key === "waist"
          ? waistOptions(profile?.sex)
          : q.options
        ).map((o) => pick(o, hi)),
      })),
      /** Answers we can fill in from the profile (age band). */
      prefill:
        kind === "idrs" ? { age: ageBand(profile?.dateOfBirth, today) } : {},
      latest,
      history: mine.slice(0, 6).map((r) => ({
        id: r.id,
        date: istDateString(r.createdAt),
        score: r.score,
        level: r.level,
        tone: levelTone(r.level),
      })),
      due: !latest || (latest.dueAgain !== null && latest.dueAgain <= today),
    };
  });
  return {
    lang: hi,
    sex: profile?.sex ?? null,
    helpline: HELPLINE,
    checks,
    body: await bodyCheck(db, userId, profile?.heightCm ?? null, hi, now),
  };
}

export type MyHealthChecks = Awaited<ReturnType<typeof myHealthChecks>>;

/** Save a finished check. `{ kind, answers: number[], share?: boolean, lang? }` */
export async function saveHealthCheck(
  db: PrismaClient,
  userId: string,
  input: { kind?: unknown; answers?: unknown; share?: unknown; lang?: unknown },
  now = new Date(),
) {
  const kind = input.kind as CheckKind;
  if (!CHECK_KINDS.includes(kind)) fail("VALIDATION_ERROR", "Choose a check.");
  const answers = Array.isArray(input.answers)
    ? input.answers.map((a) => Number(a))
    : [];
  let scored;
  try {
    scored = scoreCheck(kind, answers);
  } catch {
    fail("VALIDATION_ERROR", "Please answer every question.");
  }
  const remindAt = new Date(
    now.getTime() + remindAfter(kind, scored.level) * DAY,
  );
  const row = await db.$transaction(async (tx) => {
    // An earlier result of the same check no longer needs its reminder.
    await tx.healthCheck.updateMany({
      where: { userId, kind, remindedAt: null },
      data: { remindAt: null },
    });
    return tx.healthCheck.create({
      data: {
        userId,
        kind,
        answers,
        score: scored.score,
        level: scored.level,
        selfHarm: scored.selfHarm,
        shared: input.share === true,
        remindAt,
        createdAt: now,
      },
    });
  });
  return resultView(row, input.lang === "hi" ? "hi" : "en");
}

/** Share a result with your doctors, or stop sharing it. `{ shared: boolean }` */
export async function setHealthCheckShared(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { shared?: unknown },
) {
  if (typeof input.shared !== "boolean")
    fail("VALIDATION_ERROR", "Choose on or off.");
  const r = await db.healthCheck.updateMany({
    where: { id, userId },
    data: { shared: input.shared },
  });
  if (!r.count) fail("NOT_FOUND", "Result not found.", 404);
  return { shared: input.shared };
}

/** Height for the weight check, in cm (`null` clears it). */
export async function setHeight(
  db: PrismaClient,
  userId: string,
  input: { heightCm?: unknown },
) {
  const h = input.heightCm === null ? null : Number(input.heightCm);
  if (h !== null && (!Number.isFinite(h) || h < 50 || h > 250))
    fail("VALIDATION_ERROR", "Enter your height in cm, between 50 and 250.");
  const heightCm = h === null ? null : Math.round(h);
  await db.patientHealthProfile.upsert({
    where: { subjectKey: `${userId}:self` },
    create: {
      ownerUserId: userId,
      subjectKey: `${userId}:self`,
      allergies: [],
      heightCm,
      updatedByUserId: userId,
    },
    update: { heightCm, updatedByUserId: userId },
  });
  return { heightCm };
}

// ---------- Doctor's pre-visit brief ----------

/** Shared results from the 90 days before a visit, newest of each kind. Empty when nothing is shared. */
export async function checksForVisit(
  db: PrismaClient,
  patientUserId: string,
  visitAt: Date,
) {
  const rows = await db.healthCheck.findMany({
    where: {
      userId: patientUserId,
      shared: true,
      createdAt: {
        gte: new Date(visitAt.getTime() - 90 * DAY),
        lte: new Date(visitAt.getTime() + DAY),
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const seen = new Set<string>();
  const out: { kind: CheckKind; text: string; warn: boolean }[] = [];
  for (const r of rows) {
    if (seen.has(r.kind)) continue;
    seen.add(r.kind);
    const kind = r.kind as CheckKind;
    const label =
      kind === "idrs"
        ? "Diabetes risk (IDRS)"
        : kind === "phq9"
          ? "PHQ-9"
          : "GAD-7";
    out.push({
      kind,
      warn: levelTone(r.level) >= 2 || r.selfHarm,
      text: `${label} ${r.score}/${maxOf(kind)}, ${LEVEL_NAME[r.level as CheckLevel]?.en.toLowerCase() ?? r.level} on ${formatIstDate(r.createdAt)}${r.selfHarm ? " (answered yes to thoughts of self-harm)" : ""}`,
    });
  }
  return out;
}

// ---------- Repeat reminders (daily sweep) ----------

/** Daytime only (9 am to 8 pm IST): a gentle "time to check again" once per result. */
export async function sendCheckReminders(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOfDay(now);
  if (minute < 9 * 60 || minute >= 20 * 60) return { checkReminders: 0 };
  const due = await db.healthCheck.findMany({
    where: { remindAt: { lte: now }, remindedAt: null },
    select: { id: true, userId: true, kind: true },
    take: 500,
  });
  let sent = 0;
  for (const d of due) {
    const claimed = await db.healthCheck.updateMany({
      where: { id: d.id, remindedAt: null },
      data: { remindedAt: now, remindAt: null },
    });
    if (!claimed.count) continue;
    const kind = d.kind as CheckKind;
    await notifyUser(db, {
      userId: d.userId,
      kind: "health",
      title:
        kind === "idrs"
          ? "Time to check your diabetes risk again"
          : kind === "phq9"
            ? "How have you been feeling?"
            : "How is the worry lately?",
      body:
        kind === "idrs"
          ? "It takes a minute and shows if a sugar test is a good idea."
          : "A 2-minute check, private to you unless you share it.",
      href: "/patient/checks",
    });
    sent++;
  }
  return { checkReminders: sent };
}
