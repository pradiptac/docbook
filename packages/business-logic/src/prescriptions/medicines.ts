import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { favouriteMedicines } from "../engagement/rx-templates";

export type MedicineSuggestion = {
  medicineName: string;
  genericName: string | null;
  dosage: string;
  form: string | null;
  frequency: string;
  duration: string;
  timing: string | null;
  instructions: string | null;
  category: string | null;
  /** "usual": the doctor's own earlier prescriptions; "list": the starter list. */
  source: "usual" | "list";
};

export const MEDICINE_SEARCH_MIN = 3;

/** True when a word in `text` starts with `q` ("azi" finds Azithral, not Gliclazide). */
function wordMatch(text: string, q: string): boolean {
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}`).test(text.toLowerCase());
}

/**
 * Suggestions for the prescription writer once the doctor has typed three
 * letters: their own usual medicines first (with the dose they normally
 * give), then brand and generic matches from the starter list.
 */
export async function searchMedicines(
  db: PrismaClient,
  doctorUserId: string,
  query: string,
  limit = 10,
): Promise<MedicineSuggestion[]> {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (q.length < MEDICINE_SEARCH_MIN) return [];
  if (q.length > 60)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Search is too long.",
      400,
    );

  const [usual, rows] = await Promise.all([
    favouriteMedicines(db, doctorUserId, 60),
    db.medicineCatalog.findMany({
      where: { active: true, searchText: { contains: q } },
      take: 40,
      orderBy: { name: "asc" },
    }),
  ]);

  const out: MedicineSuggestion[] = [];
  const seen = new Set<string>();
  const push = (s: MedicineSuggestion) => {
    const key = `${s.medicineName} ${s.dosage}`.trim().toLowerCase();
    if (seen.has(key) || seen.has(s.medicineName.trim().toLowerCase())) return;
    seen.add(key);
    seen.add(s.medicineName.trim().toLowerCase());
    out.push(s);
  };

  for (const u of usual) {
    if (!wordMatch(`${u.medicineName} ${u.genericName ?? ""}`, q)) continue;
    push({
      medicineName: u.medicineName,
      genericName: u.genericName ?? null,
      dosage: u.dosage ?? "",
      form: u.form ?? null,
      frequency: u.frequency || "1-0-1",
      duration: u.duration || "5 days",
      timing: u.timing ?? null,
      instructions: u.instructions ?? null,
      category: null,
      source: "usual",
    });
  }

  const listed: (MedicineSuggestion & { rank: number })[] = [];
  for (const r of rows) {
    const base = {
      genericName: r.name,
      dosage: r.strength ?? "",
      form: r.form,
      frequency: r.frequency ?? "1-0-1",
      duration: r.duration ?? "5 days",
      timing: r.timing,
      instructions: null,
      category: r.category,
      source: "list" as const,
    };
    const name = r.name.toLowerCase();
    if (wordMatch(name, q)) {
      listed.push({
        ...base,
        medicineName: r.name,
        genericName: null,
        rank: name.startsWith(q) ? 0 : 2,
      });
    }
    for (const b of r.brands) {
      const bl = b.toLowerCase();
      if (!wordMatch(bl, q)) continue;
      // A brand like "Dolo 650" already carries the strength in its name.
      const dosage =
        r.strength && bl.includes(r.strength.toLowerCase().split(" ")[0] ?? "")
          ? ""
          : base.dosage;
      listed.push({
        ...base,
        medicineName: b,
        dosage,
        rank: bl.startsWith(q) ? 1 : 3,
      });
    }
  }
  listed.sort(
    (a, b) => a.rank - b.rank || a.medicineName.localeCompare(b.medicineName),
  );
  for (const { rank: _rank, ...s } of listed) {
    if (out.length >= limit) break;
    push(s);
  }
  return out.slice(0, limit);
}
