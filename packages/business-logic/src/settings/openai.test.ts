import type { PrismaClient } from "@docbook/database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminSettingsCategorySchema } from "@docbook/validation";
import { encryptWebhookSecret } from "../webhooks/crypto";
import {
  OPENAI_DEFAULT_BASE_URL,
  OPENAI_DEFAULT_MODEL,
  OPENAI_SETTING_KEYS,
  resolveOpenAiConfig,
  testOpenAiConnection,
} from "./openai";
import {
  SETTINGS_DEFS,
  bustSettingCache,
  listSettingsByCategory,
  testSettingsCategory,
} from "./service";

const ENV_KEYS = ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"] as const;

type StoredRow = {
  value?: string | null;
  secretValue?: string | null;
  isSecret?: boolean;
};

function dbWith(rows: Record<string, StoredRow | undefined>): PrismaClient {
  return {
    systemSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        const row = rows[where.key];
        if (!row) return null;
        return {
          key: where.key,
          value: row.value ?? null,
          secretValue: row.secretValue ?? null,
          isSecret: Boolean(row.isSecret),
        };
      },
      findMany: async () =>
        Object.entries(rows).flatMap(([key, row]) =>
          row
            ? [
                {
                  key,
                  category: "ai",
                  value: row.value ?? null,
                  secretValue: row.secretValue ?? null,
                  isSecret: Boolean(row.isSecret),
                },
              ]
            : [],
        ),
    },
  } as unknown as PrismaClient;
}

const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
  {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  bustSettingCache();
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  bustSettingCache();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("OpenAI settings resolution", () => {
  it("registers the ai category fields", () => {
    const defs = SETTINGS_DEFS.ai;
    expect(defs.map((d) => d.key)).toEqual([
      OPENAI_SETTING_KEYS.apiKey,
      OPENAI_SETTING_KEYS.baseUrl,
      OPENAI_SETTING_KEYS.model,
    ]);
    expect(defs.map((d) => d.envFallback)).toEqual([
      "OPENAI_API_KEY",
      "OPENAI_BASE_URL",
      "OPENAI_MODEL",
    ]);
    expect(defs.map((d) => ("isSecret" in d ? d.isSecret : false))).toEqual([
      true,
      false,
      false,
    ]);
    expect(adminSettingsCategorySchema.safeParse("ai").success).toBe(true);
  });

  it("prefers database values over environment", async () => {
    process.env.OPENAI_API_KEY = "sk-env-key";
    process.env.OPENAI_BASE_URL = "https://env.example/v1";
    process.env.OPENAI_MODEL = "env-model";
    const config = await resolveOpenAiConfig(
      dbWith({
        [OPENAI_SETTING_KEYS.apiKey]: {
          isSecret: true,
          secretValue: encryptWebhookSecret("sk-db-key"),
        },
        [OPENAI_SETTING_KEYS.baseUrl]: { value: "https://db.example/v1/" },
        [OPENAI_SETTING_KEYS.model]: { value: "db-model" },
      }),
    );
    expect(config.apiKey).toBe("sk-db-key");
    expect(config.apiKeySource).toBe("database");
    expect(config.baseUrl).toBe("https://db.example/v1");
    expect(config.baseUrlSource).toBe("database");
    expect(config.model).toBe("db-model");
    expect(config.modelSource).toBe("database");
  });

  it("falls back to environment when the database value is empty", async () => {
    process.env.OPENAI_API_KEY = "sk-env-key";
    process.env.OPENAI_MODEL = "env-model";
    const config = await resolveOpenAiConfig(
      dbWith({
        [OPENAI_SETTING_KEYS.apiKey]: { isSecret: true, secretValue: null },
        [OPENAI_SETTING_KEYS.baseUrl]: { value: "   " },
      }),
    );
    expect(config.apiKey).toBe("sk-env-key");
    expect(config.apiKeySource).toBe("environment");
    expect(config.baseUrl).toBe(OPENAI_DEFAULT_BASE_URL);
    expect(config.baseUrlSource).toBe("unset");
    expect(config.model).toBe("env-model");
    expect(config.modelSource).toBe("environment");
  });

  it("uses defaults when database and environment are unset", async () => {
    const config = await resolveOpenAiConfig(dbWith({}));
    expect(config.apiKey).toBeNull();
    expect(config.apiKeySource).toBe("unset");
    expect(config.baseUrl).toBe(OPENAI_DEFAULT_BASE_URL);
    expect(config.model).toBe(OPENAI_DEFAULT_MODEL);
  });

  it("caches database lookups and still sees a later env fallback", async () => {
    let calls = 0;
    const db = {
      systemSetting: {
        findUnique: async () => {
          calls += 1;
          return null;
        },
      },
    } as unknown as PrismaClient;

    const first = await resolveOpenAiConfig(db);
    expect(first.apiKey).toBeNull();
    expect(calls).toBe(3);

    process.env.OPENAI_API_KEY = "sk-later";
    const second = await resolveOpenAiConfig(db);
    expect(second.apiKey).toBe("sk-later");
    expect(second.apiKeySource).toBe("environment");
    expect(calls).toBe(3);
  });

  it("does not return the API key plaintext to the settings list", async () => {
    const secret = "sk-plaintext-should-not-leak";
    const fields = await listSettingsByCategory(
      dbWith({
        [OPENAI_SETTING_KEYS.apiKey]: {
          isSecret: true,
          secretValue: encryptWebhookSecret(secret),
        },
        [OPENAI_SETTING_KEYS.baseUrl]: { value: "https://db.example/v1" },
      }),
      "ai",
      [...SETTINGS_DEFS.ai],
    );
    const keyField = fields.find((f) => f.key === OPENAI_SETTING_KEYS.apiKey);
    expect(keyField?.value).toBeNull();
    expect(keyField?.isSecret).toBe(true);
    expect(keyField?.source).toBe("database");
    expect(keyField?.secretPreview).toBe(`••••••••${secret.slice(-4)}`);
    expect(JSON.stringify(fields)).not.toContain(secret);
  });
});

describe("OpenAI connection test", () => {
  it("reports a missing key without calling the network", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await testOpenAiConnection(dbWith({}));
    expect(result.ok).toBe(false);
    expect(result.providerMessage).toMatch(/not set/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls GET /models with the effective key and does not echo it", async () => {
    process.env.OPENAI_API_KEY = "sk-env-should-not-win";
    process.env.OPENAI_MODEL = "gpt-test";
    const secret = "sk-super-secret-value";
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(String(url)).toBe("https://llm.example/v1/models");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Bearer ${secret}`,
      );
      return new Response(
        JSON.stringify({ error: { message: `leak ${secret}` } }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await testSettingsCategory(
      dbWith({
        [OPENAI_SETTING_KEYS.apiKey]: {
          isSecret: true,
          secretValue: encryptWebhookSecret(secret),
        },
        [OPENAI_SETTING_KEYS.baseUrl]: { value: "https://llm.example/v1" },
      }),
      "ai",
    );
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
    expect(result.providerMessage).toContain("gpt-test");
    expect(result.providerMessage).not.toContain(secret);
    expect(result.providerMessage).not.toContain("sk-env-should-not-win");
  });

  it("redacts the key from provider errors", async () => {
    const secret = "sk-super-secret-value";
    process.env.OPENAI_API_KEY = secret;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: { message: `Incorrect API key ${secret} provided` },
            }),
            { status: 401 },
          ),
      ),
    );
    const result = await testOpenAiConnection(dbWith({}));
    expect(result.ok).toBe(false);
    expect(result.providerMessage).toContain("HTTP 401");
    expect(result.providerMessage).toContain("[redacted]");
    expect(result.providerMessage).not.toContain(secret);
  });

  it("refuses redirects", async () => {
    process.env.OPENAI_API_KEY = "sk-redirect-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: "https://evil.example/models" },
          }),
      ),
    );
    const result = await testOpenAiConnection(dbWith({}));
    expect(result.ok).toBe(false);
    expect(result.providerMessage).toContain("HTTP 302");
    expect(result.providerMessage).not.toContain("sk-redirect-key");
    expect(result.providerMessage).not.toContain("evil.example");
  });

  it("rejects a base URL that embeds credentials", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.OPENAI_BASE_URL = "https://user:pass@llm.example/v1";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await testOpenAiConnection(dbWith({}));
    expect(result.ok).toBe(false);
    expect(result.providerMessage).toMatch(/credentials/i);
    expect(result.providerMessage).not.toContain("pass");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
