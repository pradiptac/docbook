import type { BookingIntent } from "./parse";
import { parseBookingIntent } from "./parse";

type LlmIntentJson = {
  specialityHint?: string | null;
  cityHint?: string | null;
  queryHint?: string | null;
  wantsSoon?: boolean;
};

/**
 * OpenAI-compatible intent parse. Falls back to heuristic on any failure.
 * Activates when OPENAI_API_KEY is set (optional OPENAI_BASE_URL / OPENAI_MODEL).
 */
export async function parseBookingIntentWithLlm(
  message: string,
): Promise<BookingIntent & { provider: "heuristic" | "openai" }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return { ...parseBookingIntent(message), provider: "heuristic" };
  }

  const base =
    process.env.OPENAI_BASE_URL?.trim().replace(/\/$/, "") ||
    "https://api.openai.com/v1";
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Extract doctor-booking intent as JSON keys: specialityHint, cityHint, queryHint, wantsSoon (boolean). Use null when unknown. India cities preferred.',
          },
          { role: "user", content: message },
        ],
      }),
    });
    if (!res.ok) {
      console.warn(`[docbook:assistant:llm] HTTP ${res.status}; using heuristic`);
      return { ...parseBookingIntent(message), provider: "heuristic" };
    }
    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = body.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as LlmIntentJson;
    return {
      specialityHint: parsed.specialityHint?.trim() || null,
      cityHint: parsed.cityHint?.trim() || null,
      queryHint: parsed.queryHint?.trim() || null,
      wantsSoon: Boolean(parsed.wantsSoon),
      provider: "openai",
    };
  } catch (error) {
    console.warn("[docbook:assistant:llm] failed; using heuristic", error);
    return { ...parseBookingIntent(message), provider: "heuristic" };
  }
}
