/**
 * schema.org JSON-LD builders for public pages. Output goes through
 * `jsonLdHtml`, which escapes "<" so text can never close the script tag.
 */

export type JsonLd = Record<string, unknown>;

export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Serialise for `<script type="application/ld+json">`, escaping "<" as \u003c. */
export function jsonLdHtml(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export type PostalAddressInput = {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  pinCode?: string | null;
};

export function postalAddress(a: PostalAddressInput): JsonLd {
  const street = [a.line1, a.line2].filter(Boolean).join(", ");
  return {
    "@type": "PostalAddress",
    ...(street ? { streetAddress: street } : {}),
    ...(a.city ? { addressLocality: a.city } : {}),
    ...(a.state ? { addressRegion: a.state } : {}),
    ...(a.pinCode ? { postalCode: a.pinCode } : {}),
    addressCountry: "IN",
  };
}

/** "₹500" style price range from a fee in paise; null when unknown. */
export function priceRange(feePaise: number | null | undefined): string | null {
  if (feePaise == null) return null;
  if (feePaise === 0) return "Free";
  return `₹${Math.round(feePaise / 100).toLocaleString("en-IN")}`;
}

export function aggregateRating(average: number | null | undefined, count: number): JsonLd | null {
  if (!count || count <= 0 || average == null) return null;
  return {
    "@type": "AggregateRating",
    ratingValue: Math.round(average * 10) / 10,
    reviewCount: count,
    bestRating: 5,
    worstRating: 1,
  };
}

export function faqPage(faqs: Array<{ question: string; answer: string }>): JsonLd | null {
  if (!faqs.length) return null;
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function physicianJsonLd(input: {
  name: string;
  path: string;
  specialities: string[];
  description?: string | null;
  image?: string | null;
  address?: PostalAddressInput | null;
  feePaise?: number | null;
  averageRating?: number | null;
  reviewCount: number;
  languages?: string[];
  faqs?: Array<{ question: string; answer: string }>;
}): JsonLd[] {
  const url = absoluteUrl(input.path);
  const price = priceRange(input.feePaise);
  const rating = aggregateRating(input.averageRating, input.reviewCount);
  const physician: JsonLd = {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": `${url}#physician`,
    name: input.name,
    url,
    ...(input.specialities.length
      ? { medicalSpecialty: input.specialities.length === 1 ? input.specialities[0] : input.specialities }
      : {}),
    ...(input.description ? { description: input.description.slice(0, 300) } : {}),
    ...(input.image ? { image: absoluteUrl(input.image) } : {}),
    ...(input.address ? { address: postalAddress(input.address) } : {}),
    ...(price ? { priceRange: price } : {}),
    ...(input.languages?.length ? { knowsLanguage: input.languages } : {}),
    ...(rating ? { aggregateRating: rating } : {}),
  };
  const faq = faqPage(input.faqs ?? []);
  return faq ? [physician, { "@context": "https://schema.org", ...faq }] : [physician];
}

export function medicalClinicJsonLd(input: {
  name: string;
  path: string;
  description?: string | null;
  image?: string | null;
  phone?: string | null;
  address?: PostalAddressInput | null;
  averageRating?: number | null;
  reviewCount: number;
  departments?: string[];
}): JsonLd {
  const url = absoluteUrl(input.path);
  const rating = aggregateRating(input.averageRating, input.reviewCount);
  return {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    "@id": `${url}#clinic`,
    name: input.name,
    url,
    ...(input.description ? { description: input.description.slice(0, 300) } : {}),
    ...(input.image ? { image: absoluteUrl(input.image) } : {}),
    ...(input.phone ? { telephone: input.phone } : {}),
    ...(input.address ? { address: postalAddress(input.address) } : {}),
    ...(input.departments?.length ? { medicalSpecialty: input.departments } : {}),
    ...(rating ? { aggregateRating: rating } : {}),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}

export function itemListJsonLd(name: string, items: Array<{ name: string; path: string }>): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: absoluteUrl(it.path),
    })),
  };
}
