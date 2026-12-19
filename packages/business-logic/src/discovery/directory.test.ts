import { describe, expect, it } from "vitest";
import {
  buildDirectory,
  resolveDirectoryState,
  slugifyPlace,
  type DirectoryClinicRow,
  type DirectoryDoctorRow,
} from "./directory";

const states = [
  { name: "Karnataka", slug: "karnataka", code: "KA" },
  { name: "Maharashtra", slug: "maharashtra", code: "MH" },
];
const dentistry = { slug: "dentistry", name: "Dentistry" };
const cardiology = { slug: "cardiology", name: "Cardiology" };

function doctor(id: string, patch: Partial<DirectoryDoctorRow> = {}): DirectoryDoctorRow {
  return {
    id,
    verificationStatus: "APPROVED",
    isDemo: false,
    specialities: [dentistry],
    locations: [{ city: "Bengaluru", state: "KA" }],
    ...patch,
  };
}

function clinic(id: string, patch: Partial<DirectoryClinicRow> = {}): DirectoryClinicRow {
  return {
    id,
    slug: `clinic-${id}`,
    name: `Clinic ${id}`,
    verificationStatus: "APPROVED",
    isDemo: false,
    branches: [{ city: "Bengaluru", state: "Karnataka", isActive: true }],
    ...patch,
  };
}

describe("directory hubs", () => {
  it("counts only approved, non-demo doctors and clinics", () => {
    const dir = buildDirectory(
      [
        doctor("a"),
        doctor("b", { specialities: [dentistry, cardiology] }),
        doctor("demo", { isDemo: true }),
        doctor("draft", { verificationStatus: "DRAFT" }),
        doctor("pending", { verificationStatus: "PENDING_REVIEW", specialities: [cardiology] }),
      ],
      [
        clinic("1"),
        clinic("demo", { isDemo: true }),
        clinic("draft", { verificationStatus: "DRAFT" }),
        clinic("closed", { branches: [{ city: "Bengaluru", state: "KA", isActive: false }] }),
      ],
      states,
    );
    expect(dir.cities).toHaveLength(1);
    const hub = dir.cities[0]!;
    expect(hub).toMatchObject({
      city: "Bengaluru",
      citySlug: "bengaluru",
      state: { name: "Karnataka", slug: "karnataka" },
      doctorCount: 2,
      clinicCount: 1,
    });
    expect(hub.specialities).toEqual([
      { slug: "dentistry", name: "Dentistry", count: 2 },
      { slug: "cardiology", name: "Cardiology", count: 1 },
    ]);
    expect(hub.clinics.map((c) => c.slug)).toEqual(["clinic-1"]);
    expect(dir.specialities.find((s) => s.slug === "cardiology")?.doctorCount).toBe(1);
  });

  it("merges spellings of one city and counts a doctor once per city", () => {
    const dir = buildDirectory(
      [
        doctor("a", {
          locations: [
            { city: "new delhi", state: "Delhi" },
            { city: " New  Delhi", state: "delhi" },
          ],
        }),
        doctor("b", { locations: [{ city: "Pune", state: "maharashtra" }] }),
      ],
      [],
      states,
    );
    const delhi = dir.cities.find((c) => c.citySlug === "new-delhi");
    expect(delhi?.doctorCount).toBe(1);
    expect(delhi?.state.slug).toBe("delhi");
    expect(dir.cities.find((c) => c.citySlug === "pune")?.state.slug).toBe("maharashtra");
  });

  it("resolves states by name, code or slug", () => {
    expect(resolveDirectoryState("ka", states)?.slug).toBe("karnataka");
    expect(resolveDirectoryState("Maharashtra", states)?.slug).toBe("maharashtra");
    expect(resolveDirectoryState("  ", states)).toBeNull();
    expect(slugifyPlace("Thiruvananthapuram (Trivandrum)")).toBe("thiruvananthapuram-trivandrum");
  });
});
