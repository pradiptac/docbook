import type { PrismaClient } from "@docbook/database";
import { PUBLIC_QUESTION_WHERE } from "../community/questions";
import { getDirectory } from "./directory";

/*
 * Real content for /doctors/[city]/[speciality]: an intro, common questions
 * and related links, all built from live data. Sentences whose numbers are
 * missing are left out rather than guessed.
 */

export type FeeRange = { minPaise: number; medianPaise: number; maxPaise: number; count: number };

/** Min, median and max of the fees that are set (null when none are). */
export function feeRange(feesPaise: Array<number | null | undefined>): FeeRange | null {
  const xs = feesPaise.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  const median = xs.length % 2 ? xs[mid]! : Math.round((xs[mid - 1]! + xs[mid]!) / 2);
  return { minPaise: xs[0]!, medianPaise: median, maxPaise: xs[xs.length - 1]!, count: xs.length };
}

export function rupeesLabel(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

const NOUNS: Record<string, [string, string]> = {
  "general medicine": ["general physician", "general physicians"],
  "general physician": ["general physician", "general physicians"],
  "family medicine": ["family doctor", "family doctors"],
  "internal medicine": ["internal medicine doctor", "internal medicine doctors"],
  cardiology: ["cardiologist", "cardiologists"],
  dermatology: ["dermatologist", "dermatologists"],
  pediatrics: ["paediatrician", "paediatricians"],
  neonatology: ["neonatologist", "neonatologists"],
  orthopedics: ["orthopaedic doctor", "orthopaedic doctors"],
  gynecology: ["gynaecologist", "gynaecologists"],
  obstetrics: ["obstetrician", "obstetricians"],
  ent: ["ENT doctor", "ENT doctors"],
  psychiatry: ["psychiatrist", "psychiatrists"],
  psychology: ["psychologist", "psychologists"],
  neurology: ["neurologist", "neurologists"],
  neurosurgery: ["neurosurgeon", "neurosurgeons"],
  ophthalmology: ["eye doctor", "eye doctors"],
  dentistry: ["dentist", "dentists"],
  gastroenterology: ["gastroenterologist", "gastroenterologists"],
  nephrology: ["nephrologist", "nephrologists"],
  urology: ["urologist", "urologists"],
  pulmonology: ["pulmonologist", "pulmonologists"],
  endocrinology: ["endocrinologist", "endocrinologists"],
  diabetology: ["diabetologist", "diabetologists"],
  rheumatology: ["rheumatologist", "rheumatologists"],
  oncology: ["oncologist", "oncologists"],
  hematology: ["haematologist", "haematologists"],
  physiotherapy: ["physiotherapist", "physiotherapists"],
  "dietetics & nutrition": ["dietitian", "dietitians"],
  "general surgery": ["general surgeon", "general surgeons"],
};

/** "Dermatology" → dermatologist(s); anything unknown → "<Name> doctor(s)". */
export function specialistWord(specialityName: string, count = 1): string {
  const pair = NOUNS[specialityName.trim().toLowerCase()];
  if (pair) return count === 1 ? pair[0] : pair[1];
  return `${specialityName.trim()} ${count === 1 ? "doctor" : "doctors"}`;
}

/** "A", "A and B", "A, B and C". */
export function listWords(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export type CitySpecialityFacts = {
  city: string;
  speciality: string;
  platformName: string;
  doctorCount: number;
  fee: FeeRange | null;
  videoCount: number;
  /** Most spoken first. */
  languages: string[];
};

function feeSentence(fee: FeeRange): string {
  if (fee.minPaise === fee.maxPaise) return `The consultation fee is ${rupeesLabel(fee.minPaise)}.`;
  return `Consultation fees range from ${rupeesLabel(fee.minPaise)} to ${rupeesLabel(fee.maxPaise)}, with a typical fee of ${rupeesLabel(fee.medianPaise)}.`;
}

/** One short paragraph for the top of the page. Empty when there are no doctors. */
export function citySpecialityIntro(f: CitySpecialityFacts): string {
  if (f.doctorCount <= 0) return "";
  const noun = specialistWord(f.speciality, f.doctorCount);
  const parts = [`${f.city} has ${f.doctorCount} verified ${noun} on ${f.platformName}.`];
  if (f.fee) parts.push(feeSentence(f.fee));
  if (f.videoCount > 0) {
    parts.push(f.videoCount === f.doctorCount ? "All of them offer video visits." : `${f.videoCount} of them offer video visits.`);
  }
  if (f.languages.length) parts.push(`Languages spoken include ${listWords(f.languages.slice(0, 5))}.`);
  return parts.join(" ");
}

/** 5–6 questions and answers built from the same facts (FAQ section and FAQPage markup). */
export function citySpecialityFaqs(f: CitySpecialityFacts): Array<{ question: string; answer: string }> {
  if (f.doctorCount <= 0) return [];
  const one = specialistWord(f.speciality, 1);
  const many = specialistWord(f.speciality, 2);
  const article = /^[aeiou]/i.test(one) && !/^(eu|uro|uni|una)/i.test(one) ? "an" : "a";
  const out: Array<{ question: string; answer: string }> = [];
  if (f.fee) {
    out.push({
      question: `How much does ${article} ${one} cost in ${f.city}?`,
      answer: `${feeSentence(f.fee)} This is based on the fees of ${f.fee.count} ${specialistWord(f.speciality, f.fee.count)} in ${f.city} on ${f.platformName}. Each doctor's fee is shown before you book.`,
    });
  }
  out.push({
    question: `Can I see ${article} ${one} online?`,
    answer:
      f.videoCount > 0
        ? `Yes. ${f.videoCount} of the ${f.doctorCount} ${many} in ${f.city} offer video visits. Look for the video option on the doctor's profile when you pick a time.`
        : `None of the ${many} listed in ${f.city} offer video visits right now. You can book an in-clinic visit instead.`,
  });
  out.push({
    question: `How do I book ${article} ${one} in ${f.city}?`,
    answer: `Choose a doctor from the list, pick a free time and confirm. You can see the fee and the address before you confirm.`,
  });
  out.push({
    question: `Are the ${many} on ${f.platformName} verified?`,
    answer: `Yes. Every doctor listed here was reviewed by the ${f.platformName} team, including their medical registration, before they could be booked.`,
  });
  if (f.languages.length) {
    out.push({
      question: `Which languages do ${many} in ${f.city} speak?`,
      answer: `Between them, the ${many} here speak ${listWords(f.languages.slice(0, 6))}. Each profile lists the languages that doctor speaks.`,
    });
  }
  out.push({
    question: `How many ${many} can I book in ${f.city}?`,
    answer: `${f.doctorCount} verified ${specialistWord(f.speciality, f.doctorCount)} in ${f.city} accept online booking on ${f.platformName}.`,
  });
  return out;
}

/** Meta description with the counts (falls back to a plain line when there is no data). */
export function citySpecialityMetaDescription(f: CitySpecialityFacts): string {
  if (f.doctorCount <= 0) return `Book approved ${f.speciality} doctors in ${f.city} on ${f.platformName}.`;
  const bits = [`Compare ${f.doctorCount} verified ${specialistWord(f.speciality, f.doctorCount)} in ${f.city}`];
  if (f.fee) {
    bits.push(
      f.fee.minPaise === f.fee.maxPaise
        ? `fee ${rupeesLabel(f.fee.minPaise)}`
        : `fees ${rupeesLabel(f.fee.minPaise)}–${rupeesLabel(f.fee.maxPaise)}`,
    );
  }
  if (f.videoCount > 0) bits.push(`${f.videoCount} offer video visits`);
  return `${bits.join(", ")}. Book online on ${f.platformName}.`;
}

/** Languages ordered by how many doctors speak them (case-folded, first spelling kept). */
/** Doctor profiles store language codes ("en", "hi"); show names instead. */
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English", hi: "Hindi", bn: "Bengali", ta: "Tamil", te: "Telugu", kn: "Kannada",
  ml: "Malayalam", mr: "Marathi", gu: "Gujarati", pa: "Punjabi", or: "Odia", ur: "Urdu",
  as: "Assamese", ne: "Nepali", sa: "Sanskrit", ks: "Kashmiri", sd: "Sindhi", kok: "Konkani",
  mai: "Maithili", ar: "Arabic", fr: "French", de: "German", es: "Spanish",
};

export function topLanguages(lists: string[][], limit = 6): string[] {
  const m = new Map<string, { label: string; n: number }>();
  for (const list of lists) {
    for (const raw of new Set(list.map((x) => x.trim()).filter(Boolean))) {
      const code = raw.toLowerCase();
      const label = LANGUAGE_NAMES[code] ?? raw.charAt(0).toUpperCase() + raw.slice(1);
      const k = label.toLowerCase();
      const cur = m.get(k) ?? { label, n: 0 };
      cur.n += 1;
      m.set(k, cur);
    }
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, limit).map((x) => x.label);
}

/** Live facts and related content for one city × speciality page. */
export async function getCitySpecialityContent(
  db: PrismaClient,
  input: { city: string; citySlug: string; specialitySlug: string; specialityName: string; platformName: string },
) {
  const specialityMatch = {
    OR: [{ slug: input.specialitySlug }, { name: { equals: input.specialityName, mode: "insensitive" as const } }],
  };
  const [doctors, questions, articles, directory] = await Promise.all([
    db.doctorProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        isDemo: false,
        specialities: { some: { speciality: specialityMatch } },
        locations: { some: { city: { equals: input.city, mode: "insensitive" } } },
      },
      select: { consultationFeePaise: true, offersTelemedicine: true, languages: true },
      take: 2000,
    }),
    db.healthQuestion.findMany({
      where: { ...PUBLIC_QUESTION_WHERE, speciality: specialityMatch },
      orderBy: { answeredAt: "desc" },
      take: 5,
      select: { slug: true, title: true, _count: { select: { answers: { where: { status: "PUBLISHED" } } } } },
    }),
    db.healthArticle.findMany({
      where: { status: "PUBLISHED", speciality: specialityMatch },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: { slug: true, title: true, summary: true, readingMinutes: true },
    }),
    getDirectory(db).catch(() => null),
  ]);

  const facts: CitySpecialityFacts = {
    city: input.city,
    speciality: input.specialityName,
    platformName: input.platformName,
    doctorCount: doctors.length,
    fee: feeRange(doctors.map((d) => d.consultationFeePaise)),
    videoCount: doctors.filter((d) => d.offersTelemedicine).length,
    languages: topLanguages(doctors.map((d) => d.languages)),
  };

  const hub = directory?.cities.find((c) => c.citySlug === input.citySlug) ?? null;
  const spec = directory?.specialities.find((s) => s.slug === input.specialitySlug) ?? null;
  // Same speciality elsewhere: same state first, then the biggest cities.
  const otherCities = (spec?.cities ?? [])
    .filter((c) => c.citySlug !== input.citySlug)
    .sort((a, b) => Number(b.state.slug === hub?.state.slug) - Number(a.state.slug === hub?.state.slug) || b.count - a.count)
    .slice(0, 8)
    .map((c) => ({ city: c.city, citySlug: c.citySlug, count: c.count, sameState: c.state.slug === hub?.state.slug }));
  const otherSpecialities = (hub?.specialities ?? [])
    .filter((s) => s.slug !== input.specialitySlug)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    facts,
    intro: citySpecialityIntro(facts),
    faqs: citySpecialityFaqs(facts),
    metaDescription: citySpecialityMetaDescription(facts),
    questions: questions.map((q) => ({ slug: q.slug, title: q.title, answers: q._count.answers })),
    articles,
    otherCities,
    otherSpecialities,
  };
}

export type CitySpecialityContent = Awaited<ReturnType<typeof getCitySpecialityContent>>;
