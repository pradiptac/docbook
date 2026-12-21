import { describe, expect, it, vi } from "vitest";
import { AI_ANSWER_BOTS, AI_TRAINING_BOTS, aiCrawlerRules, buildLlmsTxt, parseFaq, validateSeoSetting } from "./config";
import { submitIndexNow } from "./health";

describe("parseFaq", () => {
  it("reads Q/A pairs separated by blank lines", () => {
    const faq = parseFaq("Q: Is it free?\nA: Yes.\n\nQ: Are doctors checked?\nA: Every one,\nbefore listing.");
    expect(faq).toEqual([
      { question: "Is it free?", answer: "Yes." },
      { question: "Are doctors checked?", answer: "Every one, before listing." },
    ]);
  });
  it("skips questions without answers", () => {
    expect(parseFaq("Q: Alone?\n\nQ: Two?\nA: Yes")).toEqual([{ question: "Two?", answer: "Yes" }]);
  });
  it("returns nothing for empty input", () => {
    expect(parseFaq(null)).toEqual([]);
  });
});

describe("validateSeoSetting", () => {
  it("requires %s in the title template", () => {
    expect(validateSeoSetting("seo.title_template", "Docbook")).toMatch(/%s/);
    expect(validateSeoSetting("seo.title_template", "%s · {site}")).toBeNull();
  });
  it("keeps the description a search-result length", () => {
    expect(validateSeoSetting("seo.default_description", "short")).not.toBeNull();
    expect(validateSeoSetting("seo.default_description", "x".repeat(120))).toBeNull();
  });
  it("only accepts known crawler policies", () => {
    expect(validateSeoSetting("seo.ai_crawlers", "search_only")).toBeNull();
    expect(validateSeoSetting("seo.ai_crawlers", "maybe")).not.toBeNull();
  });
});

describe("aiCrawlerRules", () => {
  const priv = ["/admin", "/api/"];
  it("lets every AI bot read public pages by default", () => {
    const rule = aiCrawlerRules("allow", priv)[0]!;
    expect(rule.userAgent).toEqual([...AI_ANSWER_BOTS, ...AI_TRAINING_BOTS]);
    expect(rule.disallow).toEqual(priv);
  });
  it("blocks only training bots in search_only", () => {
    const rules = aiCrawlerRules("search_only", priv);
    expect(rules[0]!.userAgent).toContain("OAI-SearchBot");
    expect(rules[1]).toEqual({ userAgent: [...AI_TRAINING_BOTS], disallow: ["/"] });
  });
  it("blocks all AI bots", () => {
    expect(aiCrawlerRules("block", priv)[0]!.disallow).toEqual(["/"]);
  });
});

describe("buildLlmsTxt", () => {
  const input = {
    name: "Docbook",
    baseUrl: "https://docbook.example",
    summary: null,
    tagline: null,
    faq: [{ question: "Is it free?", answer: "Yes." }],
    specialities: Array.from({ length: 30 }, (_, i) => ({ name: `Spec ${i}`, slug: `spec-${i}` })),
    cities: [{ name: "Pune", path: "/india/maharashtra/pune" }],
    articles: [{ title: "Fever in children", slug: "fever-children", excerpt: "When to worry." }],
    questions: [{ title: "Is a cough after flu normal?", slug: "cough-after-flu" }],
    contact: { email: "care@docbook.example", phone: null },
  };
  it("follows the llms.txt layout with absolute links", () => {
    const txt = buildLlmsTxt(input);
    expect(txt.startsWith("# Docbook\n\n> ")).toBe(true);
    expect(txt).toContain("- [Doctors in Pune](https://docbook.example/india/maharashtra/pune)");
    expect(txt).toContain("- [Fever in children](https://docbook.example/health/fever-children): When to worry.");
    expect(txt).toContain("### Is it free?");
    expect(txt).toContain("/llms-full.txt");
    expect(txt.match(/\/specialities\/spec-/g)).toHaveLength(25);
  });
  it("lists everything in the full version", () => {
    const txt = buildLlmsTxt({ ...input, full: true });
    expect(txt.match(/\/specialities\/spec-/g)).toHaveLength(30);
    expect(txt).not.toContain("Full version of this file");
  });
});

describe("submitIndexNow", () => {
  it("posts unique URLs with the key", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 202 }));
    const res = await submitIndexNow(
      { host: "docbook.example", key: "abc", keyLocation: "https://docbook.example/indexnow-key.txt", urls: ["https://docbook.example/a", "https://docbook.example/a"] },
      fetchImpl as unknown as typeof fetch,
    );
    expect(res).toEqual({ ok: true, status: 202, submitted: 1 });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ host: "docbook.example", key: "abc", urlList: ["https://docbook.example/a"] });
  });
  it("skips the call when there is nothing to send", async () => {
    const fetchImpl = vi.fn();
    expect(await submitIndexNow({ host: "h", key: "k", keyLocation: "u", urls: [] }, fetchImpl as unknown as typeof fetch)).toMatchObject({ submitted: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
