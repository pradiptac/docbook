import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_ID,
  THEME_IDS,
  THEME_INIT_SCRIPT,
  isThemeId,
  resolveThemeId,
} from "./themes";

const css = readFileSync(
  path.resolve(import.meta.dirname, "../app/globals.css"),
  "utf8",
);

function block(selector: string) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`missing selector ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}

function token(source: string, name: string) {
  const match = source.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
  if (!match) throw new Error(`missing ${name}`);
  return match[1]!.toUpperCase();
}

/** Like token(), following `var(--x)`; falls back to the shared tokens. */
function resolved(source: string, name: string, shared: string): string {
  const own = source.includes(`${name}:`) ? source : shared;
  const ref = own.match(new RegExp(`${name}:\\s*var\\((--[\\w-]+)\\)`));
  return ref ? resolved(source, ref[1]!, shared) : token(own, name);
}

function luminance(hex: string) {
  const channels = [0, 2, 4].map((index) => {
    const value = Number.parseInt(hex.slice(index + 1, index + 3), 16) / 255;
    return value <= 0.03928
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
  );
}

function contrast(foreground: string, background: string) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

describe("theme registry", () => {
  it("registers five themes and keeps Docbook Teal as the default", () => {
    expect(THEME_IDS).toEqual([
      "docbook-teal",
      "astryx-mono",
      "clinical-indigo",
      "warm-sage",
      "docbook-dark",
    ]);
    expect(DEFAULT_THEME_ID).toBe("docbook-teal");
  });

  it("allowlists every theme id in the pre-paint script", () => {
    for (const id of THEME_IDS) {
      expect(THEME_INIT_SCRIPT).toContain(`"${id}"`);
      expect(isThemeId(id)).toBe(true);
    }
    expect(isThemeId("not-a-theme")).toBe(false);
    expect(resolveThemeId("clinical-indigo")).toBe("clinical-indigo");
    expect(resolveThemeId("nope")).toBe("docbook-teal");
  });
});

describe("theme contrast", () => {
  it("keeps the teal and mono brand tokens", () => {
    const teal = block('[data-theme="docbook-teal"]');
    const mono = block('[data-theme="astryx-mono"]');
    const shared = block(":root,\n[data-theme]");
    expect(token(teal, "--db-brand")).toBe("#0E8077");
    expect(token(teal, "--db-brand-hover")).toBe("#0B6A63");
    expect(token(teal, "--db-brand-soft")).toBe("#E0F4F1");
    expect(token(teal, "--db-brand-ink")).toBe("#0A5550");
    expect(token(mono, "--db-brand")).toBe("#15110C");
    expect(token(shared, "--background")).toBe("#FFFFFF");
    expect(token(shared, "--foreground")).toBe("#15110C");
    expect(shared).toContain("color-scheme: light");
  });

  it("keeps the default teal theme at WCAG AA", () => {
    const shared = block(":root,\n[data-theme]");
    const teal = block('[data-theme="docbook-teal"]');
    const pairs: Array<[string, string, number]> = [
      ["--foreground", "--card", 7],
      ["--foreground", "--db-canvas", 7],
      ["--muted-foreground", "--card", 4.5],
      ["--muted-foreground", "--db-canvas", 4.5],
      ["--primary-foreground", "--primary", 4.5],
      ["--db-on-brand", "--db-brand-hover", 4.5],
      ["--db-brand-ink", "--db-brand-soft", 4.5],
      ["--db-brand", "--card", 4.5],
    ];
    for (const [ink, surface, minimum] of pairs) {
      const ratio = contrast(
        resolved(teal, ink, shared),
        resolved(teal, surface, shared),
      );
      expect(ratio, `${ink} on ${surface}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("keeps Midnight Dark text at WCAG AA on every surface", () => {
    const shared = block(":root,\n[data-theme]");
    const dark = block('[data-theme="docbook-dark"]');
    expect(dark).toContain("color-scheme: dark");
    const pairs: Array<[string, string, number]> = [
      ["--foreground", "--background", 7],
      ["--foreground", "--card", 7],
      ["--foreground", "--popover", 7],
      ["--muted-foreground", "--background", 4.5],
      ["--muted-foreground", "--card", 4.5],
      ["--muted-foreground", "--popover", 4.5],
      ["--db-brand", "--background", 4.5],
      ["--db-brand", "--card", 4.5],
      ["--db-on-brand", "--db-brand", 4.5],
      ["--db-on-brand", "--db-brand-hover", 4.5],
      // Primary buttons use the brand colour, so AA for text (4.5) applies.
      ["--primary-foreground", "--primary", 4.5],
      ["--destructive", "--card", 4.5],
      ["--success", "--card", 4.5],
      ["--warning", "--card", 4.5],
      ["--info", "--card", 4.5],
    ];
    for (const [ink, surface, minimum] of pairs) {
      const ratio = contrast(
        resolved(dark, ink, shared),
        resolved(dark, surface, shared),
      );
      expect(ratio, `${ink} on ${surface}`).toBeGreaterThanOrEqual(minimum);
    }
  });

  it("keeps the light editorial themes at WCAG AA", () => {
    for (const id of ["clinical-indigo", "warm-sage"] as const) {
      const theme = block(`[data-theme="${id}"]`);
      expect(theme).toContain("color-scheme: light");
      const pairs: Array<[string, string, number]> = [
        ["--foreground", "--background", 7],
        ["--foreground", "--card", 7],
        ["--muted-foreground", "--background", 4.5],
        ["--muted-foreground", "--card", 4.5],
        ["--db-on-brand", "--db-brand", 4.5],
        ["--db-on-brand", "--db-brand-hover", 4.5],
        ["--db-brand-ink", "--db-brand-soft", 4.5],
        ["--info", "--info-soft", 4.5],
        ["--primary-foreground", "--primary", 7],
      ];
      for (const [ink, surface, minimum] of pairs) {
        const ratio = contrast(token(theme, ink), token(theme, surface));
        expect(ratio, `${id} ${ink} on ${surface}`).toBeGreaterThanOrEqual(
          minimum,
        );
      }
    }
  });
});
