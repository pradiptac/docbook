import { createSection, normalizeDoc, DEFAULT_THEME } from "./normalize";
import { homeFaqStarter, sliderStarter } from "./starters";
import type { PageDoc, Section } from "./types";

function make(type: string, patch?: (s: Section) => void): Section {
  const s = createSection(type);
  if (!s) throw new Error(`Unknown section type ${type}`);
  patch?.(s);
  return s;
}

/** The current homepage expressed as sections (all copy falls back to translations). */
export function defaultHomeDoc(legacyBodyHtml?: string | null): PageDoc {
  // Patients first: search, everyday needs, specialities and doctors; the
  // invitation to doctors and clinics follows the patient content.
  const sections: Section[] = [
    make("hero", (s) => {
      s.props.variant = "scene";
    }),
    make("trustCounters"),
    make("consultTiles"),
    make("specialityTicker"),
    make("careNeeds", (s) => {
      s.design.background = "white";
    }),
    make("specialityGrid"),
    make("medicalBand", (s) => {
      s.design.background = "white";
    }),
    make("doctorCarousel"),
    make("steps", (s) => {
      s.design.background = "white";
      s.design.spacing = "spacious";
    }),
    make("careJourney"),
    make("motionCards", (s) => {
      s.design.background = "white";
    }),
    make("slider", (s) => {
      s.design.background = "white";
    }),
    make("cities"),
    make("trust"),
  ];
  if (legacyBodyHtml && legacyBodyHtml.trim()) {
    sections.push(
      make("richText", (s) => {
        s.props.html = { en: legacyBodyHtml };
        s.design.background = "white";
      }),
    );
  }
  sections.push(
    make("faq", (s) => {
      Object.assign(s.props, homeFaqStarter());
      s.design.background = "white";
    }),
    make("providerBand"),
    make("cta", (s) => {
      s.props.audience = "patients";
    }),
  );
  return { version: 2, theme: { ...DEFAULT_THEME }, sections, experiment: null };
}

/** Home sections added after the page was first built; the builder offers to add any that are missing. */
export const HOME_RECOMMENDED_TYPES = ["careNeeds", "medicalBand", "careJourney", "motionCards", "slider"] as const;

export function missingHomeSections(doc: PageDoc): string[] {
  const have = new Set(doc.sections.map((s) => s.type));
  return HOME_RECOMMENDED_TYPES.filter((t) => !have.has(t));
}

/**
 * Adds the missing recommended sections, each with its default content,
 * right after the section it follows on the default home page (or after
 * the hero when none of those is on the page). Nothing else changes.
 */
export function addMissingHomeSections(doc: PageDoc): PageDoc {
  const missing = missingHomeSections(doc);
  if (!missing.length) return doc;
  const reference = defaultHomeDoc().sections;
  const sections = [...doc.sections];
  for (const type of missing) {
    const at = reference.findIndex((s) => s.type === type);
    const fresh = reference[at];
    if (!fresh) continue;
    let insertAt = -1;
    for (let i = at - 1; i >= 0 && insertAt < 0; i--) {
      const prevType = reference[i]!.type;
      const idx = sections.map((s) => s.type).lastIndexOf(prevType);
      if (idx >= 0) insertAt = idx + 1;
    }
    if (insertAt < 0) insertAt = sections.length ? 1 : 0;
    sections.splice(insertAt, 0, fresh);
  }
  return { ...doc, sections };
}

/** The home hero layouts that shipped as the default before the moving clinic photo. */
const OLDER_HEROES = new Set(["care", "gradient"]);

const starterSlidePhotos = () => {
  const slides = sliderStarter().slides;
  return new Map(
    (Array.isArray(slides) ? (slides as Array<Record<string, unknown>>) : []).map((s) => [
      `${(s.cta as { href?: string } | undefined)?.href}`,
      s.image,
    ]),
  );
};

/** Starter slides that still show the drawing they came with, so a photo can replace it. */
function slideWithPhoto(slide: unknown, photos: Map<string, unknown>): unknown {
  const s = slide as Record<string, unknown> | null;
  if (!s || typeof s !== "object" || s.image) return slide;
  const photo = photos.get(`${(s.cta as { href?: string } | null | undefined)?.href}`);
  return photo ? { ...s, image: photo } : slide;
}

/**
 * The home page with the moving clinic photo in the hero and photos in the
 * slider. All words, buttons, pictures the admin uploaded and the order of
 * sections stay. Returns the same doc when there is nothing to change.
 */
export function applyHomePhotos(doc: PageDoc): PageDoc {
  const photos = starterSlidePhotos();
  let changed = false;
  const sections = doc.sections.map((s) => {
    if (s.type === "hero" && OLDER_HEROES.has(String(s.props.variant ?? "care"))) {
      changed = true;
      return { ...s, props: { ...s.props, variant: "scene" } };
    }
    if (s.type === "slider" && Array.isArray(s.props.slides)) {
      const before = s.props.slides as unknown[];
      const slides = before.map((slide) => slideWithPhoto(slide, photos));
      if (slides.some((slide, i) => slide !== before[i])) {
        changed = true;
        return { ...s, props: { ...s.props, slides: slides as typeof s.props.slides } };
      }
    }
    return s;
  });
  return changed ? { ...doc, sections } : doc;
}

export type StarterTemplate = {
  id: string;
  name: string;
  description: string;
  build: () => PageDoc;
};

const en = (text: string) => ({ en: text });

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: "home",
    name: "Home page",
    description: "Search-led hero, specialities, live numbers, doctors and a closing banner.",
    build: () => defaultHomeDoc(),
  },
  {
    id: "speciality",
    name: "Speciality landing",
    description: "For one speciality: reassuring intro, doctors, FAQ and booking banner.",
    build: () =>
      normalizeDoc({
        sections: [
          make("hero", (s) => {
            s.props.variant = "split";
            s.props.showBrand = false;
            s.props.eyebrow = en("Specialist care");
            s.props.headline = en("See a trusted *specialist* this week");
          }),
          make("trust"),
          make("doctorCarousel", (s) => {
            s.props.source = "speciality";
          }),
          make("features", (s) => {
            s.props.title = en("What to expect at your visit");
            s.props.items = [
              { _id: "f1", icon: "calendar", title: en("Choose a time"), body: en("Pick a slot that suits you from live calendars.") },
              { _id: "f2", icon: "stethoscope", title: en("Meet your doctor"), body: en("In clinic or by video, with time to ask questions.") },
              { _id: "f3", icon: "heart", title: en("Follow-up care"), body: en("Prescriptions and reminders stay in your account.") },
            ];
          }),
          make("faq", (s) => {
            s.props.title = en("Common questions");
          }),
          make("cta"),
        ],
      }),
  },
  {
    id: "city",
    name: "City landing",
    description: "Local page: hero, doctors in the city, partner clinics and FAQ.",
    build: () =>
      normalizeDoc({
        sections: [
          make("hero", (s) => {
            s.props.showBrand = false;
            s.props.headline = en("Book doctors *near you*");
          }),
          make("specialityGrid"),
          make("doctorCarousel", (s) => {
            s.props.source = "city";
          }),
          make("logoWall", (s) => {
            s.props.title = en("Partner clinics");
          }),
          make("faq", (s) => {
            s.props.title = en("Questions about booking here");
          }),
          make("cta"),
        ],
      }),
  },
  {
    id: "clinic-signup",
    name: "Clinic sign-up",
    description: "For clinic owners: benefits, comparison, plans, stories and a lead form.",
    build: () =>
      normalizeDoc({
        sections: [
          make("hero", (s) => {
            s.props.variant = "split";
            s.props.showBrand = false;
            s.props.showSearch = false;
            s.props.showTrustChips = false;
            s.props.eyebrow = en("For clinics and hospitals");
            s.props.headline = en("Fill your OPD with *patients who show up*");
            s.props.subheadline = en("Online booking, reminders, queues and payments in one calm dashboard.");
            s.props.primaryCta = { href: "/register/clinic", label: en("Register your clinic") };
            s.props.secondaryCta = { href: "#plans", label: en("See plans") };
          }),
          make("bento", (s) => {
            s.props.title = en("Everything your front desk needs");
            s.props.items = [
              { _id: "b1", icon: "calendar", title: en("Live online booking"), body: en("Patients book real slots from your doctors' schedules."), size: "wide", tint: "mint" },
              { _id: "b2", icon: "phone", title: en("SMS and WhatsApp reminders"), body: en("Fewer no-shows, without extra calls."), size: "small", tint: "sky" },
              { _id: "b3", icon: "users", title: en("OPD queue"), body: en("Tokens and counters that keep the waiting room calm."), size: "tall", tint: "warm" },
              { _id: "b4", icon: "rupee", title: en("Payments and invoices"), body: en("Collect online or at the desk, GST-ready."), size: "small", tint: "white" },
              { _id: "b5", icon: "video", title: en("Video consultations"), body: en("Follow-ups from home when a visit is not needed."), size: "wide", tint: "sky" },
            ];
          }),
          make("comparison", (s) => {
            s.props.title = en("Why clinics switch");
            s.props.colA = en("With DoctorX");
            s.props.colB = en("Phone and register");
            s.props.rows = [
              { _id: "r1", label: en("Bookings at any hour"), a: en("yes"), b: en("no"), c: {} },
              { _id: "r2", label: en("Automatic reminders"), a: en("yes"), b: en("no"), c: {} },
              { _id: "r3", label: en("Live queue display"), a: en("yes"), b: en("no"), c: {} },
              { _id: "r4", label: en("Set-up cost"), a: en("Free plan"), b: en("Staff time"), c: {} },
            ];
          }),
          make("pricing", (s) => {
            s.anchor = "plans";
            s.props.title = en("Simple plans");
          }),
          make("testimonials", (s) => {
            s.props.title = en("Patients notice the difference");
          }),
          make("leadForm", (s) => {
            s.props.title = en("Talk to us");
            s.props.subtitle = en("Leave your number and we will call you within one working day.");
          }),
        ],
      }),
  },
  {
    id: "campaign",
    name: "Campaign",
    description: "Short page for a health camp or offer: announcement, hero, video and form.",
    build: () =>
      normalizeDoc({
        sections: [
          make("announcement", (s) => {
            s.props.text = en("Free health check-up camp this Sunday");
          }),
          make("hero", (s) => {
            s.props.variant = "gradient";
            s.props.showBrand = false;
            s.props.showSearch = false;
            s.props.headline = en("A *free* check-up for your family");
            s.props.primaryCta = { href: "#register", label: en("Reserve a spot") };
          }),
          make("features", (s) => {
            s.props.title = en("What is included");
          }),
          make("video"),
          make("leadForm", (s) => {
            s.anchor = "register";
            s.props.audience = "patient";
            s.props.title = en("Reserve your spot");
          }),
        ],
      }),
  },
  {
    id: "article",
    name: "Article",
    description: "Readable text page with an optional image and closing banner.",
    build: () =>
      normalizeDoc({
        sections: [
          make("hero", (s) => {
            s.props.variant = "gradient";
            s.props.showBrand = false;
            s.props.showSearch = false;
            s.props.showTrustChips = false;
            s.design.spacing = "normal";
          }),
          make("richText"),
          make("cta"),
        ],
      }),
  },
  {
    id: "blank",
    name: "Blank",
    description: "Start from nothing and add sections yourself.",
    build: () => normalizeDoc({ sections: [] }),
  },
];

/** Default layout for /doctors/[city]/[speciality]; {city} and {speciality} are filled in. */
export function cityTemplateDoc(): PageDoc {
  return normalizeDoc({
    theme: { ...DEFAULT_THEME },
    sections: [
      make("hero", (s) => {
        s.props.variant = "split";
        s.props.showBrand = false;
        s.props.eyebrow = en("{speciality} in {city}");
        s.props.headline = en("Trusted *{speciality}* doctors in {city}");
        s.props.subheadline = en("Compare verified doctors, see live slots and book in a minute. Patients never pay a booking fee.");
      }),
      make("trust"),
      make("doctorCarousel", (s) => {
        s.props.source = "context";
        s.props.title = en("{speciality} doctors in {city}");
      }),
      make("steps", (s) => {
        s.design.background = "white";
      }),
      make("slider", (s) => {
        s.props.layout = "cards";
        s.props.autoplay = false;
      }),
      make("faq", (s) => {
        s.props.title = en("Questions about seeing a {speciality} doctor in {city}");
        s.props.items = [
          { _id: "q1", q: en("How do I book a {speciality} doctor in {city}?"), a: en("Pick a doctor above, choose an open slot and confirm. You only sign in when you book.") },
          { _id: "q2", q: en("Is there a booking fee?"), a: en("No. Booking is always free for patients; you pay the doctor's consultation fee only.") },
          { _id: "q3", q: en("Can I see a doctor by video?"), a: en("Many doctors offer video visits. Look for the video badge on their profile.") },
        ];
      }),
      make("cta"),
    ],
  });
}

/** Sections shown under every doctor profile; {doctor}, {city} and {speciality} are filled in. */
export function doctorProfileTemplateDoc(): PageDoc {
  return normalizeDoc({
    theme: { ...DEFAULT_THEME },
    sections: [
      make("trust", (s) => {
        s.design.spacing = "compact";
      }),
      make("faq", (s) => {
        s.props.title = en("Booking with {doctor}");
        s.props.items = [
          { _id: "q1", q: en("How do I book an appointment with {doctor}?"), a: en("Choose an open slot on this page and confirm. You only sign in when you book.") },
          { _id: "q2", q: en("Is there a booking fee?"), a: en("No. Booking is always free for patients; you pay the consultation fee only.") },
          { _id: "q3", q: en("Can I reschedule?"), a: en("Yes. Open your visit from Visits and pick a new time, subject to the doctor's policy.") },
        ];
      }),
    ],
  });
}

/** Sections shown under every clinic profile; {clinic} and {city} are filled in. */
export function clinicProfileTemplateDoc(): PageDoc {
  return normalizeDoc({
    theme: { ...DEFAULT_THEME },
    sections: [
      make("trust", (s) => {
        s.design.spacing = "compact";
      }),
      make("faq", (s) => {
        s.props.title = en("Visiting {clinic}");
        s.props.items = [
          { _id: "q1", q: en("How do I book at {clinic}?"), a: en("Pick a doctor at this clinic, choose an open slot and confirm.") },
          { _id: "q2", q: en("Is there a booking fee?"), a: en("No. Booking is always free for patients.") },
        ];
      }),
    ],
  });
}
