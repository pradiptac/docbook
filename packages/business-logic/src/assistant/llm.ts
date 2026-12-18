import type { PrismaClient } from "@docbook/database";
import { redactSecret, resolveOpenAiConfig } from "../settings/openai";
import type { BookingIntent } from "./parse";
import { parseBookingIntent } from "./parse";

type LlmIntentJson = {
  specialityHint?: string | null;
  cityHint?: string | null;
  queryHint?: string | null;
  wantsSoon?: boolean;
};

/**
 * OpenAI-compatible intent parse. Falls back to the heuristic parser when the
 * API key is missing or the request fails.
 * Config: database settings (`ai.openai_*`) first, then OPENAI_API_KEY /
 * OPENAI_BASE_URL / OPENAI_MODEL, then https://api.openai.com/v1 and gpt-4o-mini.
 */
export async function parseBookingIntentWithLlm(
  db: PrismaClient,
  message: string,
): Promise<BookingIntent & { provider: "heuristic" | "openai" }> {
  const heuristic = () => ({
    ...parseBookingIntent(message),
    provider: "heuristic" as const,
  });

  let apiKey: string | null = null;
  try {
    const config = await resolveOpenAiConfig(db);
    apiKey = config.apiKey;
    if (!apiKey) return heuristic();

    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Extract doctor-booking intent as JSON keys: specialityHint, cityHint, queryHint, wantsSoon (boolean). Use null when unknown. India cities preferred.",
          },
          { role: "user", content: message },
        ],
      }),
    });
    if (!res.ok) {
      console.warn(
        `[docbook:assistant:llm] HTTP ${res.status}; using heuristic`,
      );
      return heuristic();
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
    const detail = error instanceof Error ? error.message : "unknown error";
    console.warn(
      "[docbook:assistant:llm] failed; using heuristic",
      redactSecret(detail, apiKey),
    );
    return heuristic();
  }
}
