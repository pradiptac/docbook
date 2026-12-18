import type { PrismaClient } from "@docbook/database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encryptWebhookSecret } from "../webhooks/crypto";
import { OPENAI_SETTING_KEYS } from "../settings/openai";
import { bustSettingCache } from "../settings/service";
import { parseBookingIntentWithLlm } from "./llm";

const ENV_KEYS = ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"] as const;
const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
  {};

function dbWith(
  rows: Record<
    string,
    { value?: string | null; secretValue?: string | null; isSecret?: boolean }
  >,
): PrismaClient {
  return {
    systemSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        const row = rows[where.key];
        if (!row) return null;
        return {
          value: row.value ?? null,
          secretValue: row.secretValue ?? null,
          isSecret: Boolean(row.isSecret),
        };
      },
    },
  } as unknown as PrismaClient;
}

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

describe("parseBookingIntentWithLlm", () => {
  it("stays on the heuristic parser when no key is configured", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const intent = await parseBookingIntentWithLlm(
      dbWith({}),
      "Need a cardiologist in Mumbai tomorrow",
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(intent.provider).toBe("heuristic");
    expect(intent.cityHint).toBe("Mumbai");
    expect(intent.specialityHint).toBe("cardiology");
  });

  it("sends the database key, base URL, and model", async () => {
    process.env.OPENAI_API_KEY = "sk-env-key";
    process.env.OPENAI_MODEL = "env-model";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model?: string };
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer sk-db-key",
      );
      expect(body.model).toBe("db-model");
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  specialityHint: "dermatology",
                  cityHint: "Pune",
                  queryHint: null,
                  wantsSoon: false,
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const intent = await parseBookingIntentWithLlm(
      dbWith({
        [OPENAI_SETTING_KEYS.apiKey]: {
          isSecret: true,
          secretValue: encryptWebhookSecret("sk-db-key"),
        },
        [OPENAI_SETTING_KEYS.baseUrl]: { value: "https://llm.example/v1/" },
        [OPENAI_SETTING_KEYS.model]: { value: "db-model" },
      }),
      "skin rash",
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://llm.example/v1/chat/completions",
    );
    expect(intent).toMatchObject({
      provider: "openai",
      specialityHint: "dermatology",
      cityHint: "Pune",
      wantsSoon: false,
    });
  });

  it("uses the environment when the database has no row", async () => {
    process.env.OPENAI_API_KEY = "sk-env-key";
    process.env.OPENAI_BASE_URL = "https://env.example/v1";
    process.env.OPENAI_MODEL = "env-model";
    const fetchMock = vi.fn(
      async (_url: unknown, _init?: RequestInit) =>
        new Response("nope", { status: 503 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const intent = await parseBookingIntentWithLlm(dbWith({}), "dermatologist");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "https://env.example/v1/chat/completions",
    );
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer sk-env-key",
    );
    expect(JSON.parse(String(init?.body)).model).toBe("env-model");
    expect(intent.provider).toBe("heuristic");
    expect(intent.specialityHint).toBe("dermatology");
  });

  it("redacts the key when the request throws", async () => {
    const secret = "sk-secret-key-xyz";
    process.env.OPENAI_API_KEY = secret;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error(`socket hang up ${secret}`);
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const intent = await parseBookingIntentWithLlm(dbWith({}), "dermatologist");
    expect(intent.provider).toBe("heuristic");
    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).toContain("[redacted]");
    expect(logged).not.toContain(secret);
  });
});
