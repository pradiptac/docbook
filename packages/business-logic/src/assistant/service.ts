import type { PrismaClient } from "@docbook/database";
import type { BookingAssistantInput } from "@docbook/validation";
import { searchDoctors } from "../discovery/service";
import { parseBookingIntentWithLlm } from "./llm";
import { intentSummary } from "./parse";

export type AssistantSuggestion = {
  id: string;
  slug: string;
  displayName: string | null;
  specialities: string[];
  city: string | null;
  feePaise: number | null;
  nextAvailableAt: string | null;
  bookUrl: string;
  profileUrl: string;
};

export type BookingAssistantReply = {
  reply: string;
  intent: {
    speciality: string | null;
    city: string | null;
    query: string | null;
    wantsSoon: boolean;
  };
  suggestions: AssistantSuggestion[];
  searchUrl: string;
};

export async function runBookingAssistant(
  db: PrismaClient,
  input: BookingAssistantInput,
): Promise<BookingAssistantReply> {
  const intent = await parseBookingIntentWithLlm(db, input.message);
  const city = input.city?.trim() || intent.cityHint || undefined;
  const speciality = intent.specialityHint || undefined;
  const q = intent.queryHint || undefined;

  const { results: doctors } = await searchDoctors(db, {
    q,
    city,
    speciality,
    limit: 5,
  });

  let ranked = doctors;
  if (intent.wantsSoon) {
    ranked = [...doctors].sort((a, b) => {
      if (!a.nextAvailableAt && !b.nextAvailableAt) return 0;
      if (!a.nextAvailableAt) return 1;
      if (!b.nextAvailableAt) return -1;
      return a.nextAvailableAt.localeCompare(b.nextAvailableAt);
    });
  }

  const suggestions: AssistantSuggestion[] = ranked.slice(0, 5).map((d) => ({
    id: d.id,
    slug: d.slug,
    displayName: d.displayName,
    specialities: d.specialities.map((s) => s.name),
    city: d.primaryLocation?.city ?? null,
    feePaise: d.consultationFeePaise,
    nextAvailableAt: d.nextAvailableAt,
    bookUrl: `/book/${d.slug}`,
    profileUrl: `/doctor/${d.slug}`,
  }));

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (city) params.set("city", city);
  if (speciality) params.set("speciality", speciality);
  const searchUrl = `/search${params.size ? `?${params.toString()}` : ""}`;

  const summary = intentSummary({
    ...intent,
    cityHint: city ?? null,
  });

  let reply: string;
  if (suggestions.length === 0) {
    reply = `I looked for ${summary} but did not find approved doctors yet. Try another city or speciality, or browse search.`;
  } else {
    const names = suggestions
      .slice(0, 3)
      .map((s) => s.displayName ?? s.slug)
      .join(", ");
    reply = `Based on ${summary}, here are ${suggestions.length} doctor${suggestions.length === 1 ? "" : "s"} you can book: ${names}. Pick one below or refine your request.`;
  }

  return {
    reply,
    intent: {
      speciality: speciality ?? null,
      city: city ?? null,
      query: q ?? null,
      wantsSoon: intent.wantsSoon,
    },
    suggestions,
    searchUrl,
  };
}
