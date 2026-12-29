import { describe, expect, it } from "vitest";
import { PATIENT_NAV } from "@/components/layout/nav-config";
import { QUICK_LINK_GROUPS } from "./patient-quick-links";

describe("patient quick links", () => {
  const menu = new Set(PATIENT_NAV.flatMap((g) => g.items).map((i) => i.href));
  const links = QUICK_LINK_GROUPS.flatMap((g) => g.pages).map((p) => `/patient/${p}`);

  it("points only at pages that are in the menu", () => {
    expect(links.filter((l) => !menu.has(l))).toEqual([]);
  });

  it("lists no page twice", () => {
    expect(new Set(links).size).toBe(links.length);
  });
});
