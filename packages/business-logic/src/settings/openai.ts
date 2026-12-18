import type { PrismaClient } from "@docbook/database";
import {
  getSystemSetting,
  type SettingSource,
  type SettingsTestResult,
} from "./service";

export const OPENAI_DEFAULT_BASE_URL = "https://api.openai.com/v1";
export const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";

export const OPENAI_SETTING_KEYS = {
  apiKey: "ai.openai_api_key",
  baseUrl: "ai.openai_base_url",
  model: "ai.openai_model",
} as const;

const TEST_TIMEOUT_MS = 12_000;

export type OpenAiConfig = {
  apiKey: string | null;
  baseUrl: string;
  model: string;
  apiKeySource: SettingSource;
  baseUrlSource: SettingSource;
  modelSource: SettingSource;
};

export function redactSecret(message: string, secret: string | null): string {
  if (!secret) return message;
  return message.split(secret).join("[redacted]");
}

function normalizeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("OpenAI base URL is not a valid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("OpenAI base URL must use http or https.");
  }
  if (url.username || url.password) {
    throw new Error("OpenAI base URL must not include credentials.");
  }
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

/**
 * Database value when non-empty, otherwise process.env, otherwise defaults.
 * `getSystemSetting` caches the database read.
 */
export async function resolveOpenAiConfig(
  db: PrismaClient,
): Promise<OpenAiConfig> {
  const [apiKey, baseUrl, model] = await Promise.all([
    getSystemSetting(db, OPENAI_SETTING_KEYS.apiKey, "OPENAI_API_KEY"),
    getSystemSetting(db, OPENAI_SETTING_KEYS.baseUrl, "OPENAI_BASE_URL"),
    getSystemSetting(db, OPENAI_SETTING_KEYS.model, "OPENAI_MODEL"),
  ]);

  return {
    apiKey: apiKey.value,
    baseUrl: normalizeBaseUrl(baseUrl.value ?? OPENAI_DEFAULT_BASE_URL),
    model: model.value ?? OPENAI_DEFAULT_MODEL,
    apiKeySource: apiKey.source,
    baseUrlSource: baseUrl.value ? baseUrl.source : "unset",
    modelSource: model.value ? model.source : "unset",
  };
}

async function readOpenAiError(res: Response, secret: string): Promise<string> {
  const text = await res.text().catch(() => "");
  let message = text.replace(/\s+/g, " ").trim();
  try {
    const json = JSON.parse(text) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof json.error === "string") message = json.error;
    else if (json.error && typeof json.error.message === "string") {
      message = json.error.message;
    } else if (typeof json.message === "string") message = json.message;
  } catch {
    // Keep the sliced response text.
  }
  return redactSecret(
    message.replace(/\s+/g, " ").trim().slice(0, 180),
    secret,
  );
}

/** Lightweight authenticated GET /models. Never includes the API key. */
export async function testOpenAiConnection(
  db: PrismaClient,
): Promise<SettingsTestResult> {
  const started = Date.now();
  const latencyMs = () => Date.now() - started;

  let config: OpenAiConfig;
  try {
    config = await resolveOpenAiConfig(db);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "OpenAI configuration is invalid.";
    const providerMessage = /decrypt|unable to authenticate/i.test(message)
      ? "Stored OpenAI setting could not be decrypted. Re-save the secret."
      : message;
    return { ok: false, latencyMs: latencyMs(), providerMessage };
  }

  if (!config.apiKey) {
    return {
      ok: false,
      latencyMs: latencyMs(),
      providerMessage:
        "OpenAI API key is not set. Save it here or set OPENAI_API_KEY.",
    };
  }

  try {
    const res = await fetch(`${config.baseUrl}/models`, {
      method: "GET",
      redirect: "manual",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      signal: AbortSignal.timeout(TEST_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => undefined);
      return {
        ok: false,
        latencyMs: latencyMs(),
        providerMessage: redactSecret(
          `OpenAI base URL returned HTTP ${res.status}. Redirects are not followed.`,
          config.apiKey,
        ),
      };
    }

    if (!res.ok) {
      const detail = await readOpenAiError(res, config.apiKey);
      const suffix = detail ? `: ${detail}` : ".";
      return {
        ok: false,
        latencyMs: latencyMs(),
        providerMessage: redactSecret(
          `OpenAI returned HTTP ${res.status}${suffix}`,
          config.apiKey,
        ),
      };
    }

    await res.body?.cancel().catch(() => undefined);
    const modelLabel = config.model.replace(/\s+/g, " ").slice(0, 80);
    return {
      ok: true,
      latencyMs: latencyMs(),
      providerMessage: redactSecret(
        `Connected. Booking intent will use model ${modelLabel}.`,
        config.apiKey,
      ),
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "OpenAI request failed.";
    return {
      ok: false,
      latencyMs: latencyMs(),
      providerMessage: redactSecret(
        `Could not reach OpenAI: ${message}`,
        config.apiKey,
      ),
    };
  }
}
