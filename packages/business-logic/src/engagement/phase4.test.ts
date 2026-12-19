import { afterEach, describe, expect, it } from "vitest";
import {
  createMetaWhatsAppProvider,
  createTwilioWhatsAppProvider,
  getWhatsAppProvider,
  setWhatsAppProviderForTests,
  templateFor,
  toE164,
  whatsAppStatus,
} from "./whatsapp";
import { VACCINE_SCHEDULE, vaccineState } from "./vaccines";
import { weekStartOf } from "./roster";

const DAY = 86_400_000;

describe("toE164", () => {
  it("normalises Indian mobiles", () => {
    expect(toE164("98765 43210")).toBe("+919876543210");
    expect(toE164("+91 98765-43210")).toBe("+919876543210");
    expect(toE164("919876543210")).toBe("+919876543210");
    expect(toE164("12345")).toBeNull();
    expect(toE164(null)).toBeNull();
  });
});

describe("whatsapp provider", () => {
  afterEach(() => {
    setWhatsAppProviderForTests(undefined);
    delete process.env.WHATSAPP_PROVIDER;
    delete process.env.WHATSAPP_TEMPLATE_VISIT_CALL;
  });

  it("is off until configured", () => {
    delete process.env.WHATSAPP_PROVIDER;
    expect(getWhatsAppProvider()).toBeNull();
    expect(whatsAppStatus().enabled).toBe(false);
  });

  it("reports missing settings without secrets", () => {
    process.env.WHATSAPP_PROVIDER = "meta";
    const s = whatsAppStatus();
    expect(s.enabled).toBe(false);
    expect(s.missing).toContain("WHATSAPP_META_TOKEN");
  });

  it("lets env override a template name", () => {
    expect(templateFor("visit_call")).toBe("docbook_visit_call");
    process.env.WHATSAPP_TEMPLATE_VISIT_CALL = "clinic_call_v2";
    expect(templateFor("visit_call")).toBe("clinic_call_v2");
  });

  it("sends a Meta template with cleaned params", async () => {
    let sent: { url: string; body: Record<string, unknown> } | null = null;
    const p = createMetaWhatsAppProvider({
      token: "t",
      phoneId: "123",
      fetchImpl: (async (url: string, init: RequestInit) => {
        sent = { url, body: JSON.parse(String(init.body)) };
        return new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] }), { status: 200 });
      }) as unknown as typeof fetch,
    });
    const r = await p.send({ to: "+919876543210", template: "docbook_follow_up", language: "en", params: ["Dr A", "line1\nline2", "https://x"] });
    expect(r.messageId).toBe("wamid.1");
    expect(sent!.url).toContain("/123/messages");
    const tpl = (sent!.body as { template: { components: { parameters: { text: string }[] }[] } }).template;
    expect(sent!.body.to).toBe("919876543210");
    expect(tpl.components[0]!.parameters[1]!.text).toBe("line1 line2");
  });

  it("raises provider errors", async () => {
    const p = createTwilioWhatsAppProvider({
      accountSid: "AC1",
      authToken: "x",
      from: "+14155238886",
      fetchImpl: (async () => new Response(JSON.stringify({ message: "bad template" }), { status: 400 })) as unknown as typeof fetch,
    });
    await expect(p.send({ to: "+919876543210", template: "HX1", language: "en", params: [] })).rejects.toThrow("bad template");
  });
});

describe("vaccines", () => {
  it("has unique keys in age order", () => {
    const keys = VACCINE_SCHEDULE.map((v) => v.key);
    expect(new Set(keys).size).toBe(keys.length);
    const ages = VACCINE_SCHEDULE.map((v) => v.ageDays);
    expect([...ages].sort((a, b) => a - b)).toEqual(ages);
  });

  it("classifies doses", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    expect(vaccineState(new Date(now.getTime() - 60 * DAY), null, now)).toBe("overdue");
    expect(vaccineState(new Date(now.getTime() - 10 * DAY), null, now)).toBe("due");
    expect(vaccineState(new Date(now.getTime() + 10 * DAY), null, now)).toBe("due");
    expect(vaccineState(new Date(now.getTime() + 40 * DAY), null, now)).toBe("upcoming");
    expect(vaccineState(new Date(now.getTime() - 60 * DAY), now, now)).toBe("given");
  });
});

describe("roster weeks", () => {
  it("starts on Monday", () => {
    expect(weekStartOf("2026-12-19")).toBe("2026-12-14"); // Saturday
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(weekStartOf("2026-12-14")).toBe("2026-12-14"); // Monday
  });
});
