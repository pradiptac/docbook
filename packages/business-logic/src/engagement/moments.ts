import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getPointsConfig, pointsTable } from "./care-points";
import { istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";
import type { TipTopic } from "./tip-library";

/**
 * Plan I3: moments that matter. A yearly check-up list by age and sex,
 * birthdays (with a small care-points gift), "one year with Dr X", and
 * seasonal or local health alerts. Shown on Home; the daily sweep sends the
 * birthday, anniversary and "take care now" alert notices once each.
 */

const DAY = 86_400_000;

// ---------- Yearly check-ups ----------

export type CheckupItem = {
  key: string;
  topic: TipTopic;
  title: string;
  titleHi: string;
  why: string;
  whyHi: string;
  minAge: number;
  maxAge?: number;
  sex?: "female" | "male";
  /** Due again this many years after the last one. */
  everyYears: number;
  /** Search words for "Find a doctor". */
  search: string;
};

export const CHECKUP_ITEMS: CheckupItem[] = [
  {
    key: "growth",
    topic: "child",
    title: "Growth and development check",
    titleHi: "बढ़त और विकास की जाँच",
    why: "Height, weight and milestones once a year.",
    whyHi: "साल में एक बार लंबाई, वज़न और विकास।",
    minAge: 0,
    maxAge: 17,
    everyYears: 1,
    search: "paediatrician",
  },
  {
    key: "dental",
    topic: "hygiene",
    title: "Dental check",
    titleHi: "दाँतों की जाँच",
    why: "Catches cavities and gum problems early.",
    whyHi: "कैविटी और मसूड़ों की परेशानी जल्दी पकड़ में आती है।",
    minAge: 3,
    everyYears: 1,
    search: "dentist",
  },
  {
    key: "bp",
    topic: "heart",
    title: "Blood pressure check",
    titleHi: "ब्लड प्रेशर जाँच",
    why: "High BP often has no signs.",
    whyHi: "हाई बीपी के अक्सर कोई लक्षण नहीं होते।",
    minAge: 18,
    everyYears: 1,
    search: "general physician",
  },
  {
    key: "sugar",
    topic: "sugar",
    title: "Blood sugar test",
    titleHi: "ब्लड शुगर जाँच",
    why: "Fasting sugar or HbA1c finds diabetes early.",
    whyHi: "फ़ास्टिंग शुगर या HbA1c से डायबिटीज़ जल्दी पता चलती है।",
    minAge: 30,
    everyYears: 1,
    search: "diabetologist",
  },
  {
    key: "lipids",
    topic: "heart",
    title: "Cholesterol test",
    titleHi: "कोलेस्ट्रॉल जाँच",
    why: "Helps keep your heart healthy.",
    whyHi: "दिल को सेहतमंद रखने में मदद करता है।",
    minAge: 35,
    everyYears: 2,
    search: "general physician",
  },
  {
    key: "breast",
    topic: "pregnancy",
    title: "Breast check with a doctor",
    titleHi: "डॉक्टर से स्तन जाँच",
    why: "Ask about a mammogram after 40.",
    whyHi: "40 के बाद मैमोग्राम के बारे में पूछें।",
    minAge: 30,
    sex: "female",
    everyYears: 1,
    search: "gynaecologist",
  },
  {
    key: "cervical",
    topic: "pregnancy",
    title: "Cervical screening (Pap or HPV test)",
    titleHi: "सर्वाइकल जाँच (पैप या HPV टेस्ट)",
    why: "A quick test that prevents cervical cancer.",
    whyHi: "एक छोटा टेस्ट जो सर्वाइकल कैंसर से बचाता है।",
    minAge: 25,
    maxAge: 65,
    sex: "female",
    everyYears: 3,
    search: "gynaecologist",
  },
  {
    key: "thyroid",
    topic: "pregnancy",
    title: "Thyroid test",
    titleHi: "थायरॉइड जाँच",
    why: "Tiredness and weight change can be thyroid.",
    whyHi: "थकान और वज़न में बदलाव थायरॉइड से हो सकते हैं।",
    minAge: 35,
    sex: "female",
    everyYears: 3,
    search: "endocrinologist",
  },
  {
    key: "eyes",
    topic: "general",
    title: "Eye check",
    titleHi: "आँखों की जाँच",
    why: "Checks sight, glaucoma and cataract.",
    whyHi: "नज़र, ग्लूकोमा और मोतियाबिंद की जाँच।",
    minAge: 40,
    everyYears: 2,
    search: "ophthalmologist",
  },
  {
    key: "colon",
    topic: "medicine",
    title: "Bowel (colon) screening",
    titleHi: "आँत (कोलन) की जाँच",
    why: "A simple stool test, or ask your doctor.",
    whyHi: "एक आसान मल जाँच, या अपने डॉक्टर से पूछें।",
    minAge: 50,
    maxAge: 75,
    everyYears: 1,
    search: "gastroenterologist",
  },
  {
    key: "flu",
    topic: "season",
    title: "Flu vaccine",
    titleHi: "फ़्लू का टीका",
    why: "Best before winter each year.",
    whyHi: "हर साल सर्दी से पहले लगवाना अच्छा।",
    minAge: 60,
    everyYears: 1,
    search: "general physician",
  },
  {
    key: "hearing",
    topic: "elder",
    title: "Hearing check",
    titleHi: "सुनने की जाँच",
    why: "Hearing loss is common and treatable.",
    whyHi: "कम सुनना आम है और इलाज हो सकता है।",
    minAge: 60,
    everyYears: 2,
    search: "ENT",
  },
  {
    key: "bone",
    topic: "elder",
    title: "Bone strength (DEXA) scan",
    titleHi: "हड्डियों की मज़बूती (DEXA) जाँच",
    why: "Finds weak bones before a fall.",
    whyHi: "गिरने से पहले कमज़ोर हड्डियाँ पता चलती हैं।",
    minAge: 65,
    sex: "female",
    everyYears: 2,
    search: "orthopaedic",
  },
];

/** Pure: whole years between a birth date (yyyy-mm-dd) and today. */
export function momentAge(dob: string, today: string): number {
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

/** Pure: check-ups that suit a person. Unknown sex shows only the shared ones. */
export function checkupsFor(
  age: number,
  sex: string | null | undefined,
): CheckupItem[] {
  return CHECKUP_ITEMS.filter(
    (i) =>
      age >= i.minAge &&
      (i.maxAge == null || age <= i.maxAge) &&
      (!i.sex || i.sex === sex),
  );
}

/** Pure: the year a check-up is next due, given the last year it was done. */
export function nextDueYear(
  item: Pick<CheckupItem, "everyYears">,
  lastYear: number | null,
  thisYear: number,
): number {
  return lastYear == null
    ? thisYear
    : Math.max(thisYear, lastYear + item.everyYears);
}

/** Pure: is today this person's birthday? 29 Feb counts on 28 Feb in other years. */
export function isBirthday(dob: string, today: string): boolean {
  const md = dob.slice(5);
  const tmd = today.slice(5);
  if (md === tmd) return true;
  const y = Number(today.slice(0, 4));
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return md === "02-29" && tmd === "02-28" && !leap;
}

/** Pure: days from today until the next birthday (0 = today). */
export function daysToBirthday(dob: string, today: string): number {
  for (let i = 0; i < 366; i++) {
    const d = new Date(Date.parse(`${today}T00:00:00Z`) + i * DAY)
      .toISOString()
      .slice(0, 10);
    if (isBirthday(dob, d)) return i;
  }
  return 366;
}

type Subject = {
  subjectKey: string;
  name: string;
  dob: string | null;
  sex: string | null;
  self: boolean;
};

async function subjectsOf(
  db: PrismaClient,
  userId: string,
): Promise<Subject[]> {
  const [user, profiles, patient] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.patientHealthProfile.findMany({
      where: { ownerUserId: userId },
      select: { subjectKey: true, sex: true, dateOfBirth: true },
    }),
    db.patientProfile.findUnique({
      where: { userId },
      select: {
        familyMembers: {
          select: {
            id: true,
            fullName: true,
            relationship: true,
            dateOfBirth: true,
            sex: true,
          },
        },
      },
    }),
  ]);
  const prof = new Map(profiles.map((p) => [p.subjectKey, p]));
  const day = (d: Date | null | undefined) =>
    d ? d.toISOString().slice(0, 10) : null;
  const selfRow = patient?.familyMembers.find((f) => f.relationship === "SELF");
  const selfProf = prof.get(`${userId}:self`);
  const out: Subject[] = [
    {
      subjectKey: `${userId}:self`,
      name: user?.name?.split(/\s+/)[0] ?? "You",
      dob: day(selfProf?.dateOfBirth) ?? day(selfRow?.dateOfBirth),
      sex: selfProf?.sex ?? selfRow?.sex ?? null,
      self: true,
    },
  ];
  for (const f of patient?.familyMembers ?? []) {
    if (f.relationship === "SELF") continue;
    const p = prof.get(`${userId}:${f.id}`);
    out.push({
      subjectKey: `${userId}:${f.id}`,
      name: f.fullName.split(/\s+/)[0] ?? f.fullName,
      dob: day(p?.dateOfBirth) ?? day(f.dateOfBirth),
      sex: p?.sex ?? f.sex ?? null,
      self: false,
    });
  }
  return out.slice(0, 12);
}

export type CheckupRow = {
  key: string;
  topic: TipTopic;
  title: string;
  why: string;
  everyYears: number;
  lastYear: number | null;
  doneThisYear: boolean;
  dueYear: number;
  search: string;
};

/** The yearly check-up list for everyone in the account. */
export async function myCheckups(
  db: PrismaClient,
  userId: string,
  lang = "en",
  now = new Date(),
) {
  const today = istDateString(now);
  const year = Number(today.slice(0, 4));
  const subjects = await subjectsOf(db, userId);
  const done = await db.checkupDone.findMany({
    where: { subjectKey: { in: subjects.map((s) => s.subjectKey) } },
    select: { subjectKey: true, itemKey: true, year: true },
  });
  const last = new Map<string, number>();
  for (const d of done) {
    const k = `${d.subjectKey}|${d.itemKey}`;
    last.set(k, Math.max(last.get(k) ?? 0, d.year));
  }
  const hi = lang === "hi";
  const people = subjects.map((s) => {
    if (!s.dob)
      return {
        subjectKey: s.subjectKey,
        name: s.name,
        self: s.self,
        age: null,
        needsDetails: true,
        items: [] as CheckupRow[],
      };
    const age = momentAge(s.dob, today);
    const items = checkupsFor(age, s.sex).map((i) => {
      const lastYear = last.get(`${s.subjectKey}|${i.key}`) ?? null;
      return {
        key: i.key,
        topic: i.topic,
        title: hi ? i.titleHi : i.title,
        why: hi ? i.whyHi : i.why,
        everyYears: i.everyYears,
        lastYear,
        doneThisYear: lastYear === year,
        dueYear: nextDueYear(i, lastYear, year),
        search: i.search,
      };
    });
    return {
      subjectKey: s.subjectKey,
      name: s.name,
      self: s.self,
      age,
      needsDetails: !s.sex && age >= 18,
      items,
    };
  });
  const dueNow = people.reduce(
    (n, p) =>
      n + p.items.filter((i) => i.dueYear <= year && !i.doneThisYear).length,
    0,
  );
  return { year, lang: hi ? "hi" : "en", people, dueNow };
}

export type MyCheckups = Awaited<ReturnType<typeof myCheckups>>;

/** Tick (or untick) a check-up as done this year. */
export async function markCheckup(
  db: PrismaClient,
  userId: string,
  input: { subjectKey?: unknown; itemKey?: unknown; done?: unknown },
  now = new Date(),
) {
  const subjects = await subjectsOf(db, userId);
  const s = subjects.find((x) => x.subjectKey === input.subjectKey);
  if (!s) throw new AuthorizationError("NOT_FOUND", "Person not found.", 404);
  const item = CHECKUP_ITEMS.find((i) => i.key === input.itemKey);
  if (!item)
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a check-up.", 400);
  const today = istDateString(now);
  const year = Number(today.slice(0, 4));
  if (input.done === false) {
    await db.checkupDone.deleteMany({
      where: { subjectKey: s.subjectKey, itemKey: item.key, year },
    });
    return { done: false };
  }
  await db.checkupDone.upsert({
    where: {
      subjectKey_itemKey_year: {
        subjectKey: s.subjectKey,
        itemKey: item.key,
        year,
      },
    },
    create: {
      subjectKey: s.subjectKey,
      userId,
      itemKey: item.key,
      year,
      doneOn: new Date(`${today}T00:00:00Z`),
    },
    update: {},
  });
  return { done: true };
}

// ---------- Seasonal and local alerts ----------

export type AlertSeed = {
  key: string;
  title: string;
  titleHi: string;
  body: string;
  bodyHi: string;
  topic: TipTopic;
  months: number[];
  cities?: string[];
};

export const BUILTIN_ALERTS: AlertSeed[] = [
  {
    key: "dengue",
    topic: "season",
    months: [7, 8, 9, 10],
    title: "Dengue and malaria season",
    titleHi: "डेंगू और मलेरिया का मौसम",
    body: "Empty standing water at home each week and use a mosquito net. See a doctor for fever with body ache or rash.",
    bodyHi:
      "हर हफ़्ते घर में जमा पानी खाली करें और मच्छरदानी लगाएँ। बुखार के साथ बदन दर्द या दाने हों तो डॉक्टर को दिखाएँ।",
  },
  {
    key: "rain-water",
    topic: "water",
    months: [6, 7, 8, 9],
    title: "Safe water in the rains",
    titleHi: "बारिश में साफ़ पानी",
    body: "Boil or filter drinking water and wash hands before eating. Loose motions with weakness need ORS and a doctor.",
    bodyHi:
      "पीने का पानी उबालें या फ़िल्टर करें और खाने से पहले हाथ धोएँ। कमज़ोरी के साथ दस्त हों तो ORS लें और डॉक्टर को दिखाएँ।",
  },
  {
    key: "heat",
    topic: "water",
    months: [4, 5, 6],
    title: "Hot days ahead",
    titleHi: "गर्मी के दिन",
    body: "Drink water often, stay indoors from 12 to 3 pm, and check on older family members. Dizziness or confusion in the heat needs urgent care.",
    bodyHi:
      "बार-बार पानी पिएँ, दोपहर 12 से 3 बजे तक घर में रहें और बड़ों का ध्यान रखें। गर्मी में चक्कर या उलझन हो तो तुरंत इलाज कराएँ।",
  },
  {
    key: "winter-flu",
    topic: "season",
    months: [12, 1],
    title: "Cold and flu season",
    titleHi: "सर्दी-ज़ुकाम का मौसम",
    body: "Keep warm, wash hands often, and keep children and older people away from those with a cough. A flu vaccine helps people over 60.",
    bodyHi:
      "गर्म रहें, बार-बार हाथ धोएँ और बच्चों और बड़ों को खाँसी वालों से दूर रखें। 60 से ऊपर वालों को फ़्लू का टीका मदद करता है।",
  },
  {
    key: "air-quality",
    topic: "season",
    months: [11, 12, 1],
    cities: [
      "delhi",
      "new delhi",
      "noida",
      "gurugram",
      "gurgaon",
      "ghaziabad",
      "faridabad",
      "lucknow",
      "kanpur",
      "patna",
    ],
    title: "Poor air in your city",
    titleHi: "आपके शहर में ख़राब हवा",
    body: "On smoggy days, walk indoors, keep windows shut in the morning, and keep inhalers handy if you have asthma.",
    bodyHi:
      "धुंध वाले दिन घर के अंदर टहलें, सुबह खिड़कियाँ बंद रखें और अस्थमा हो तो इनहेलर पास रखें।",
  },
];

let alertsSeeded = false;
export async function ensureAlertLibrary(db: PrismaClient) {
  if (alertsSeeded) return;
  await db.healthAlert.createMany({
    data: BUILTIN_ALERTS.map((a) => ({
      ...a,
      cities: a.cities ?? [],
      level: "info",
    })),
    skipDuplicates: true,
  });
  alertsSeeded = true;
}

const cleanCity = (c: string) => c.trim().toLowerCase();

/** Pure: is this alert live today for this city? */
export function alertLive(
  a: {
    active: boolean;
    cities: string[];
    months: number[];
    startsOn: Date | null;
    endsOn: Date | null;
  },
  city: string | null,
  today: string,
): boolean {
  if (!a.active) return false;
  if (a.cities.length && !(city && a.cities.includes(cleanCity(city))))
    return false;
  const month = Number(today.slice(5, 7));
  if (a.months.length && !a.months.includes(month)) return false;
  if (a.startsOn && today < a.startsOn.toISOString().slice(0, 10)) return false;
  if (a.endsOn && today > a.endsOn.toISOString().slice(0, 10)) return false;
  return true;
}

/** The patient's city: where their latest booked visit was. */
export async function patientCity(
  db: PrismaClient,
  userId: string,
): Promise<string | null> {
  const a = await db.appointment.findFirst({
    where: {
      patientUserId: userId,
      OR: [
        { clinicBranchId: { not: null } },
        { practiceLocationId: { not: null } },
      ],
    },
    orderBy: { startsAt: "desc" },
    select: {
      clinicBranch: { select: { city: true } },
      practiceLocation: { select: { city: true } },
    },
  });
  return a?.clinicBranch?.city ?? a?.practiceLocation?.city ?? null;
}

// ---------- Home moments ----------

export type Moment = {
  key: string;
  kind: "birthday" | "familyBirthday" | "anniversary" | "alert" | "checkups";
  topic: TipTopic | "birthday" | "anniversary";
  level: "info" | "watch";
  title: string;
  body: string;
  lang: "en" | "hi";
  href: string | null;
  points?: number;
};

const L = (hi: boolean, en: string, h: string) => (hi ? h : en);

async function firstVisitAnniversaries(
  db: PrismaClient,
  userId: string,
  today: string,
) {
  const rows = await db.$queryRaw<{ doctorProfileId: string; first: Date }[]>`
    SELECT "doctorProfileId", MIN("startsAt") AS first
    FROM appointment
    WHERE "patientUserId" = ${userId} AND status = 'COMPLETED'
    GROUP BY "doctorProfileId"`;
  const out: { doctorProfileId: string; years: number; day: string }[] = [];
  for (const r of rows) {
    const first = istDateString(r.first);
    const years = Number(today.slice(0, 4)) - Number(first.slice(0, 4));
    if (years < 1) continue;
    const anniv = `${today.slice(0, 4)}${first.slice(4)}`;
    const diff =
      (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${anniv}T00:00:00Z`)) /
      DAY;
    if (diff >= 0 && diff <= 6)
      out.push({ doctorProfileId: r.doctorProfileId, years, day: anniv });
  }
  return out;
}

async function doctorName(db: PrismaClient, id: string) {
  const d = await db.doctorProfile.findUnique({
    where: { id },
    select: { displayName: true, user: { select: { name: true } } },
  });
  return d ? d.displayName?.trim() || d.user.name : "your doctor";
}

async function giveBirthdayPoints(
  db: PrismaClient,
  userId: string,
  year: number,
) {
  const cfg = await getPointsConfig(db);
  if (!cfg.enabled) return 0;
  const p = pointsTable(cfg.perVisit).birthday;
  const r = await db.carePointEntry.createMany({
    data: [{ userId, points: p, reason: "birthday", refId: String(year) }],
    skipDuplicates: true,
  });
  return r.count ? p : 0;
}

/** Moments for the Home page, most personal first; closed ones are left out. */
export async function myMoments(
  db: PrismaClient,
  userId: string,
  lang = "en",
  now = new Date(),
) {
  await ensureAlertLibrary(db);
  const today = istDateString(now);
  const year = Number(today.slice(0, 4));
  const hi = lang === "hi";
  const lg = hi ? "hi" : "en";
  const out: Moment[] = [];
  const subjects = await subjectsOf(db, userId);
  const me = subjects[0]!;

  if (me.dob) {
    // The birthday card stays for three days.
    const since =
      (Date.parse(`${today}T00:00:00Z`) -
        Date.parse(`${year}-${me.dob.slice(5)}T00:00:00Z`)) /
      DAY;
    if (isBirthday(me.dob, today) || (since > 0 && since <= 2)) {
      const points = await giveBirthdayPoints(db, userId, year);
      const cfg = await getPointsConfig(db);
      out.push({
        key: `birthday:${year}`,
        kind: "birthday",
        topic: "birthday",
        level: "info",
        title: L(hi, `Happy birthday, ${me.name}`, `जन्मदिन मुबारक, ${me.name}`),
        body: L(
          hi,
          "Wishing you a healthy year. A birthday is a good time to book your yearly check-ups.",
          "आपका साल सेहतमंद रहे। जन्मदिन सालाना जाँच बुक करने का अच्छा समय है।",
        ),
        lang: lg,
        href: "/patient/checkups",
        points:
          points || (cfg.enabled ? pointsTable(cfg.perVisit).birthday : 0),
      });
    }
  }
  for (const s of subjects.slice(1)) {
    if (!s.dob) continue;
    const n = daysToBirthday(s.dob, today);
    if (n > 7) continue;
    const date = new Date(Date.parse(`${today}T00:00:00Z`) + n * DAY)
      .toISOString()
      .slice(0, 10);
    const age = momentAge(s.dob, date);
    const dd = `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
    out.push({
      key: `fbday:${s.subjectKey}:${year}`,
      kind: "familyBirthday",
      topic: "birthday",
      level: "info",
      title:
        n === 0
          ? L(
              hi,
              `${s.name} turns ${age} today`,
              `आज ${s.name} ${age} साल के हो गए`,
            )
          : L(
              hi,
              `${s.name} turns ${age} on ${dd}`,
              `${dd} को ${s.name} ${age} साल के होंगे`,
            ),
      body: L(
        hi,
        "A good moment to check their vaccines and yearly check-ups.",
        "उनके टीके और सालाना जाँच देखने का अच्छा समय है।",
      ),
      lang: lg,
      href: "/patient/checkups",
    });
  }

  for (const a of await firstVisitAnniversaries(db, userId, today)) {
    const name = await doctorName(db, a.doctorProfileId);
    out.push({
      key: `anniv:${a.doctorProfileId}:${year}`,
      kind: "anniversary",
      topic: "anniversary",
      level: "info",
      title:
        a.years === 1
          ? L(hi, `One year with ${name}`, `${name} के साथ एक साल`)
          : L(
              hi,
              `${a.years} years with ${name}`,
              `${name} के साथ ${a.years} साल`,
            ),
      body: L(
        hi,
        "Thank you for trusting your care with us. You can send a thank-you note or book a check-up.",
        "हम पर भरोसा करने के लिए धन्यवाद। आप धन्यवाद संदेश भेज सकते हैं या जाँच बुक कर सकते हैं।",
      ),
      lang: lg,
      href: "/patient/appointments",
    });
  }

  const city = await patientCity(db, userId);
  const alerts = (
    await db.healthAlert.findMany({
      where: { active: true },
      orderBy: [{ level: "desc" }, { createdAt: "desc" }],
      take: 100,
    })
  )
    .filter((a) => alertLive(a, city, today))
    // Local alerts before the ones for everyone.
    .sort(
      (x, y) =>
        Number(y.level === "watch") - Number(x.level === "watch") ||
        y.cities.length - x.cities.length,
    )
    .slice(0, 2);
  for (const a of alerts) {
    const useHi = hi && !!a.titleHi && !!a.bodyHi;
    out.push({
      key: `alert:${a.id}:${a.months.length ? today.slice(0, 7) : "once"}`,
      kind: "alert",
      topic: a.topic as TipTopic,
      level: a.level === "watch" ? "watch" : "info",
      title: useHi ? a.titleHi! : a.title,
      body: useHi ? a.bodyHi! : a.body,
      lang: useHi ? "hi" : "en",
      href: null,
    });
  }

  const checkups = await myCheckups(db, userId, lang, now);
  if (checkups.dueNow > 0) {
    out.push({
      key: `checkups:${today.slice(0, 7)}`,
      kind: "checkups",
      topic: "heart",
      level: "info",
      title: L(
        hi,
        `${checkups.dueNow} yearly check-ups due`,
        `${checkups.dueNow} सालाना जाँच बाकी`,
      ),
      body: L(
        hi,
        "See which ones suit each person in your family, and tick them off when done.",
        "देखें परिवार में किसके लिए कौन-सी जाँच है, और होने पर टिक करें।",
      ),
      lang: lg,
      href: "/patient/checkups",
    });
  } else if (checkups.people[0]?.needsDetails) {
    out.push({
      key: `checkups-details:${year}`,
      kind: "checkups",
      topic: "heart",
      level: "info",
      title: L(hi, "See your yearly check-ups", "अपनी सालाना जाँच देखें"),
      body: L(
        hi,
        "Add your date of birth and sex in your health record to see the check-ups that suit you.",
        "अपनी उम्र के हिसाब से जाँच देखने के लिए हेल्थ रिकॉर्ड में जन्मतिथि और लिंग जोड़ें।",
      ),
      lang: lg,
      href: "/patient/health",
    });
  }

  const closed = new Set(
    (
      await db.patientMoment.findMany({
        where: {
          userId,
          key: { in: out.map((m) => m.key) },
          dismissedAt: { not: null },
        },
        select: { key: true },
      })
    ).map((m) => m.key),
  );
  return out.filter((m) => !closed.has(m.key)).slice(0, 5);
}

export async function dismissMoment(
  db: PrismaClient,
  userId: string,
  input: { key?: unknown },
) {
  const key = typeof input.key === "string" ? input.key.slice(0, 200) : "";
  if (!/^(birthday|fbday|anniv|alert|checkups|checkups-details):/.test(key))
    throw new AuthorizationError("VALIDATION_ERROR", "Unknown moment.", 400);
  await db.patientMoment.upsert({
    where: { userId_key: { userId, key } },
    create: { userId, key, dismissedAt: new Date() },
    update: { dismissedAt: new Date() },
  });
  return { closed: true };
}

// ---------- Admin: alerts ----------

function cleanAlert(input: Record<string, unknown>, partial: boolean) {
  const str = (v: unknown, min: number, max: number, label: string) => {
    if (typeof v !== "string" || v.trim().length < min || v.trim().length > max)
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        `${label} must be ${min} to ${max} characters.`,
        400,
      );
    return v.trim();
  };
  const opt = (v: unknown, max: number) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
  const data: Record<string, unknown> = {};
  if (!partial || input.title !== undefined)
    data.title = str(input.title, 3, 80, "Title");
  if (!partial || input.body !== undefined)
    data.body = str(input.body, 10, 400, "Message");
  if (!partial || input.titleHi !== undefined)
    data.titleHi = opt(input.titleHi, 80);
  if (!partial || input.bodyHi !== undefined)
    data.bodyHi = opt(input.bodyHi, 400);
  if (!partial || input.level !== undefined)
    data.level = input.level === "watch" ? "watch" : "info";
  if (!partial || input.topic !== undefined)
    data.topic =
      typeof input.topic === "string" ? input.topic.slice(0, 20) : "season";
  if (!partial || input.cities !== undefined) {
    const raw = Array.isArray(input.cities)
      ? input.cities
      : typeof input.cities === "string"
        ? input.cities.split(",")
        : [];
    data.cities = [
      ...new Set(raw.map((c) => cleanCity(String(c))).filter(Boolean)),
    ].slice(0, 30);
  }
  if (!partial || input.months !== undefined) {
    const m = Array.isArray(input.months) ? input.months : [];
    data.months = [
      ...new Set(
        m.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 12),
      ),
    ].sort((a, b) => a - b);
  }
  for (const f of ["startsOn", "endsOn"] as const) {
    if (partial && input[f] === undefined) continue;
    const v = input[f];
    if (v == null || v === "") data[f] = null;
    else if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))
      data[f] = new Date(`${v}T00:00:00Z`);
    else
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "Choose a valid date.",
        400,
      );
  }
  if (input.active !== undefined) data.active = input.active === true;
  if (!partial && !(data.months as number[]).length && !data.startsOn)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Choose the months it repeats in, or a start date.",
      400,
    );
  if (
    data.startsOn &&
    data.endsOn &&
    (data.endsOn as Date) < (data.startsOn as Date)
  )
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "The end date is before the start date.",
      400,
    );
  if (
    !!data.titleHi !== !!data.bodyHi &&
    (data.titleHi !== undefined || data.bodyHi !== undefined) &&
    !partial
  )
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Add both the Hindi title and message, or neither.",
      400,
    );
  return data;
}

export async function adminAlerts(db: PrismaClient, now = new Date()) {
  await ensureAlertLibrary(db);
  const today = istDateString(now);
  const rows = await db.healthAlert.findMany({
    orderBy: [{ active: "desc" }, { createdAt: "desc" }],
    take: 1000,
  });
  const closed = await db.patientMoment.groupBy({
    by: ["key"],
    where: { key: { startsWith: "alert:" }, dismissedAt: { not: null } },
    _count: { _all: true },
  });
  const closedBy = new Map<string, number>();
  for (const c of closed) {
    const id = c.key.split(":")[1]!;
    closedBy.set(id, (closedBy.get(id) ?? 0) + c._count._all);
  }
  const sent = await db.patientMoment.groupBy({
    by: ["key"],
    where: { key: { startsWith: "alert:" }, notifiedAt: { not: null } },
    _count: { _all: true },
  });
  const sentBy = new Map<string, number>();
  for (const c of sent) {
    const id = c.key.split(":")[1]!;
    sentBy.set(id, (sentBy.get(id) ?? 0) + c._count._all);
  }
  return rows.map((a) => ({
    id: a.id,
    builtin: !!a.key,
    title: a.title,
    titleHi: a.titleHi,
    body: a.body,
    bodyHi: a.bodyHi,
    topic: a.topic,
    level: a.level,
    cities: a.cities,
    months: a.months,
    startsOn: a.startsOn?.toISOString().slice(0, 10) ?? null,
    endsOn: a.endsOn?.toISOString().slice(0, 10) ?? null,
    active: a.active,
    liveToday: alertLive({ ...a, cities: [] }, null, today),
    notified: sentBy.get(a.id) ?? 0,
    closed: closedBy.get(a.id) ?? 0,
  }));
}

export async function adminCreateAlert(
  db: PrismaClient,
  userId: string,
  input: Record<string, unknown>,
) {
  const data = cleanAlert(input, false);
  const a = await db.healthAlert.create({
    data: {
      ...(data as { title: string; body: string }),
      createdByUserId: userId,
    },
  });
  return { id: a.id };
}

export async function adminUpdateAlert(
  db: PrismaClient,
  id: string,
  input: Record<string, unknown>,
) {
  const a = await db.healthAlert.findUnique({ where: { id } });
  if (!a) throw new AuthorizationError("NOT_FOUND", "Alert not found.", 404);
  const keys = Object.keys(input).filter((k) => k !== "active");
  const data = keys.length
    ? cleanAlert(
        {
          ...a,
          ...input,
          startsOn: input.startsOn ?? a.startsOn?.toISOString().slice(0, 10),
          endsOn: input.endsOn ?? a.endsOn?.toISOString().slice(0, 10),
        },
        true,
      )
    : {};
  if (input.active !== undefined) data.active = input.active === true;
  await db.healthAlert.update({ where: { id }, data });
  return { id };
}

// ---------- Daily notices ----------

async function claim(db: PrismaClient, userId: string, key: string) {
  const r = await db.patientMoment.createMany({
    data: [{ userId, key, notifiedAt: new Date() }],
    skipDuplicates: true,
  });
  if (r.count) return true;
  const u = await db.patientMoment.updateMany({
    where: { userId, key, notifiedAt: null },
    data: { notifiedAt: new Date() },
  });
  return u.count > 0;
}

/** Sweep step, after 9 am IST: birthday, anniversary and "take care now" alert notices, each once. */
export async function sendMoments(db: PrismaClient, now = new Date()) {
  if (istMinuteOfDay(now) < 9 * 60) return { moments: 0 };
  await ensureAlertLibrary(db);
  const today = istDateString(now);
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  const y = year;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const mds = md === "02-28" && !leap ? ["02-28", "02-29"] : [md];
  let sent = 0;

  const bdays = await db.$queryRaw<{ ownerUserId: string }[]>`
    SELECT DISTINCT "ownerUserId" FROM patient_health_profile
    WHERE "familyMemberId" IS NULL AND "dateOfBirth" IS NOT NULL
      AND to_char("dateOfBirth", 'MM-DD') = ANY(${mds})
    LIMIT 2000`;
  for (const b of bdays) {
    if (!(await claim(db, b.ownerUserId, `birthday:${year}`))) continue;
    const points = await giveBirthdayPoints(db, b.ownerUserId, year);
    await notifyUser(db, {
      userId: b.ownerUserId,
      kind: "health",
      title: "Happy birthday from DoctorX",
      body: points
        ? `Wishing you a healthy year. We've added ${points} care points as a gift.`
        : "Wishing you a healthy year.",
      href: "/patient/checkups",
    }).catch(() => null);
    sent++;
  }

  const anniv = await db.$queryRaw<
    { patientUserId: string; doctorProfileId: string; years: number }[]
  >`
    SELECT "patientUserId", "doctorProfileId",
      (${year} - EXTRACT(YEAR FROM MIN("startsAt") AT TIME ZONE 'Asia/Kolkata'))::int AS years
    FROM appointment
    WHERE status = 'COMPLETED' AND "patientUserId" IS NOT NULL
    GROUP BY "patientUserId", "doctorProfileId"
    HAVING to_char(MIN("startsAt") AT TIME ZONE 'Asia/Kolkata', 'MM-DD') = ${md}
      AND EXTRACT(YEAR FROM MIN("startsAt") AT TIME ZONE 'Asia/Kolkata') < ${year}
    LIMIT 2000`;
  for (const a of anniv) {
    if (
      !(await claim(db, a.patientUserId, `anniv:${a.doctorProfileId}:${year}`))
    )
      continue;
    const name = await doctorName(db, a.doctorProfileId);
    await notifyUser(db, {
      userId: a.patientUserId,
      kind: "health",
      title:
        a.years === 1
          ? `One year with ${name}`
          : `${a.years} years with ${name}`,
      body: "Thank you for trusting your care with us. Time for a check-up?",
      href: "/patient/appointments",
    }).catch(() => null);
    sent++;
  }

  // "Take care now" alerts reach patients who visited in those cities in the last year.
  const watch = (
    await db.healthAlert.findMany({
      where: { active: true, level: "watch" },
      take: 20,
    })
  ).filter((a) => alertLive({ ...a, cities: [] }, null, today));
  for (const a of watch) {
    const key = `alert:${a.id}:${a.months.length ? today.slice(0, 7) : "once"}`;
    const since = new Date(now.getTime() - 365 * DAY);
    const users = a.cities.length
      ? await db.$queryRaw<{ id: string }[]>`
          SELECT DISTINCT ap."patientUserId" AS id
          FROM appointment ap
          LEFT JOIN clinic_branch cb ON cb.id = ap."clinicBranchId"
          LEFT JOIN doctor_practice_location pl ON pl.id = ap."practiceLocationId"
          WHERE ap."patientUserId" IS NOT NULL AND ap."startsAt" >= ${since}
            AND lower(trim(COALESCE(cb.city, pl.city))) = ANY(${a.cities})
          LIMIT 2000`
      : [];
    for (const u of users) {
      if (!(await claim(db, u.id, key))) continue;
      await notifyUser(db, {
        userId: u.id,
        kind: "health",
        title: a.title,
        body: a.body,
        href: "/patient",
      }).catch(() => null);
      sent++;
    }
  }
  return { moments: sent };
}
