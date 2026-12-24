import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { recordStoreForKey } from "../storage/record-store";
import { addLabValue, LAB_TESTS, type LabTestKey } from "./lab-values";

/**
 * Read lab values out of an uploaded PDF report. Text PDFs only (most lab
 * PDFs are); photos and scans are not read. Nothing is saved until the
 * patient checks the values and confirms.
 */

export type FoundValue = {
  test: LabTestKey;
  label: string;
  unit: string;
  value: number;
  /** The report line it came from, to show next to the value. */
  line: string;
  /** Converted from another unit (e.g. mmol/L). */
  converted: string | null;
};

type Rule = {
  test: LabTestKey;
  name: RegExp;
  /** Lines that mention the test but are not its value. */
  skip?: RegExp;
  /** Other units: [pattern, factor to multiply by, label]. */
  units?: Array<[RegExp, number, string]>;
};

// Order matters: HbA1c before haemoglobin, LDL/HDL before total cholesterol.
const RULES: Rule[] = [
  {
    test: "hba1c",
    name: /\bhb\s*a1c\b|\bhba1c\b|glyc(?:at|osyl)ed\s+ha?emoglobin|\ba1c\b/i,
    skip: /mmol\/mol/i,
  },
  {
    test: "fbs",
    name: /fasting\s+(?:blood\s+|plasma\s+)?(?:glucose|sugar)|(?:glucose|sugar)[\s,(-]*fasting|\bfbs\b|\bfpg\b/i,
    units: [[/mmol\/l/i, 18, "mmol/L"]],
  },
  { test: "tsh", name: /\btsh\b|thyroid\s+stimulating\s+hormone/i },
  {
    test: "ldl",
    name: /\bldl(?:[\s-]*c(?:holesterol)?)?\b|low\s+density\s+lipoprotein/i,
    skip: /\bvldl\b|ratio/i,
    units: [[/mmol\/l/i, 38.67, "mmol/L"]],
  },
  {
    test: "hdl",
    name: /\bhdl(?:[\s-]*c(?:holesterol)?)?\b|high\s+density\s+lipoprotein/i,
    skip: /ratio/i,
    units: [[/mmol\/l/i, 38.67, "mmol/L"]],
  },
  {
    test: "tg",
    name: /triglycerides?/i,
    units: [[/mmol\/l/i, 88.57, "mmol/L"]],
  },
  {
    test: "chol",
    name: /total\s+cholesterol|cholesterol[\s,(-]*total|serum\s+cholesterol|^\s*cholesterol\b/i,
    skip: /\b(?:ldl|hdl|vldl)\b|ratio/i,
    units: [[/mmol\/l/i, 38.67, "mmol/L"]],
  },
  {
    test: "hb",
    name: /\bha?emoglobin\b|\bhgb\b|^\s*hb\b/i,
    skip: /a1c|glyc|mean\s+corpuscular|\bmch/i,
    units: [[/g\/l\b/i, 0.1, "g/L"]],
  },
  {
    test: "creatinine",
    name: /creatinine/i,
    skip: /clearance|urine|ratio|egfr/i,
    units: [[/[µu]mol\/l/i, 1 / 88.4, "µmol/L"]],
  },
  {
    test: "uric",
    name: /uric\s+acid/i,
    units: [[/[µu]mol\/l/i, 1 / 59.48, "µmol/L"]],
  },
  {
    test: "vitd",
    name: /(?:25[\s-]*(?:\(?oh\)?|hydroxy)[\s-]*)?vitamin\s*d\s*(?:[23]\b)?(?:,?\s*total)?|25[\s-]*(?:\(?oh\)?|hydroxy)[\s-]*(?:vitamin\s*)?d\b/i,
    units: [[/nmol\/l/i, 0.4, "nmol/L"]],
  },
  {
    test: "b12",
    name: /vitamin\s*b[\s-]*12|cobalamin|cyanocobalamin/i,
    units: [[/pmol\/l/i, 1.355, "pmol/L"]],
  },
];

const NUM = /(?<![\w.])(\d{1,4}(?:\.\d{1,3})?)(?![\d])/;

/**
 * Pure: the part of a line after the test name, with the numbers that are not
 * the result taken out: anything in brackets ("(25-OH)", "(70-110 mg/dL)"),
 * reference ranges ("70 - 110") and ordinals ("3rd Generation").
 */
export function valuePart(rest: string): string {
  return rest
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\b\d+(?:st|nd|rd|th)\b(?:\s*generation)?/gi, " ")
    .replace(/(?<![\w.])\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?(?![\d.])/g, " ");
}

/** Pure: find lab values in report text, one per test (the first plausible one). */
export function parseLabText(text: string): FoundValue[] {
  const out = new Map<LabTestKey, FoundValue>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (line.length < 3 || line.length > 200) continue;
    for (const rule of RULES) {
      if (out.has(rule.test)) continue;
      const m = rule.name.exec(line);
      if (!m) continue;
      if (rule.skip?.test(line)) continue;
      const rest = valuePart(line.slice(m.index + m[0].length));
      const n = NUM.exec(rest);
      if (!n) continue;
      const spec = LAB_TESTS[rule.test];
      let value = Number(n[1]);
      let converted: string | null = null;
      const unitText = rest.slice(
        n.index + n[0].length,
        n.index + n[0].length + 16,
      );
      for (const [re, factor, label] of rule.units ?? []) {
        if (re.test(unitText)) {
          value = value * factor;
          converted = `${n[1]} ${label}`;
          break;
        }
      }
      if (value < spec.min || value > spec.max) continue;
      out.set(rule.test, {
        test: rule.test,
        label: spec.label,
        unit: spec.unit,
        value: Number(value.toFixed(spec.decimals)),
        line: line.slice(0, 120),
        converted,
      });
      break; // one test per line
    }
  }
  const order = Object.keys(LAB_TESTS) as LabTestKey[];
  return [...out.values()].sort(
    (a, b) => order.indexOf(a.test) - order.indexOf(b.test),
  );
}

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** Pure: the report date, from lines like "Collected on: 12/03/2026" or "Reported 12-Mar-2026". */
export function parseReportDate(text: string, today: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .filter((l) => /collect|sample|report|date|receiv|regist/i.test(l));
  for (const l of lines) {
    let m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/.exec(l);
    let d: string | null = null;
    if (m) d = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
    else if (
      (m = /\b(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s,-]+(\d{4})\b/.exec(l)) &&
      MONTHS[m[2]!.toLowerCase()]
    ) {
      d = `${m[3]}-${String(MONTHS[m[2]!.toLowerCase()]).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
    }
    if (!d) continue;
    const t = Date.parse(`${d}T00:00:00Z`);
    // Date.parse accepts 31/02; a real date survives the round trip.
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d)
      continue;
    if (d > today || d < "2000-01-01") continue;
    return d;
  }
  return null;
}

/** PDF to text, keeping each printed line on its own line. */
export async function pdfLines(body: Uint8Array): Promise<string> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(body));
  const pages: string[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const rows = new Map<number, Array<{ x: number; s: string }>>();
    for (const item of content.items as Array<{
      str?: string;
      transform?: number[];
    }>) {
      if (!item.str || !item.transform) continue;
      const y = Math.round(item.transform[5]! / 3) * 3;
      const row = rows.get(y) ?? [];
      row.push({ x: item.transform[4]!, s: item.str });
      rows.set(y, row);
    }
    const ys = [...rows.keys()].sort((a, b) => b - a);
    pages.push(
      ys
        .map((y) =>
          rows
            .get(y)!
            .sort((a, b) => a.x - b.x)
            .map((r) => r.s)
            .join(" "),
        )
        .join("\n"),
    );
  }
  return pages.join("\n");
}

export type ReadReport = {
  recordId: string;
  readable: boolean;
  reason: string | null;
  takenOn: string;
  familyMemberId: string | null;
  values: FoundValue[];
  alreadySaved: LabTestKey[];
};

/** Read one of the patient's own reports. */
export async function readReportValues(
  db: PrismaClient,
  userId: string,
  recordId: string,
  now = new Date(),
): Promise<ReadReport> {
  const row = await db.healthRecord.findUnique({ where: { id: recordId } });
  if (!row || row.ownerUserId !== userId)
    throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  const today = new Date(now.getTime() + 330 * 60_000)
    .toISOString()
    .slice(0, 10);
  const base = {
    recordId,
    takenOn: row.recordDate.toISOString().slice(0, 10),
    familyMemberId: row.familyMemberId,
    alreadySaved: (
      await db.labValue.findMany({
        where: { recordId },
        select: { test: true },
      })
    ).map((v) => v.test as LabTestKey),
  };
  if (row.contentType !== "application/pdf") {
    return {
      ...base,
      readable: false,
      reason: "Photos can't be read yet. Type the values in instead.",
      values: [],
    };
  }
  let text = "";
  try {
    const body = await (
      await recordStoreForKey(db, row.objectKey)
    ).get(row.objectKey);
    text = await pdfLines(body);
  } catch {
    return {
      ...base,
      readable: false,
      reason: "This PDF couldn't be opened.",
      values: [],
    };
  }
  if (text.replace(/\s/g, "").length < 20) {
    return {
      ...base,
      readable: false,
      reason:
        "This PDF is a scanned image, so there is no text to read. Type the values in instead.",
      values: [],
    };
  }
  const values = parseLabText(text);
  return {
    ...base,
    takenOn: parseReportDate(text, today) ?? base.takenOn,
    readable: true,
    reason: values.length
      ? null
      : "No common test values found in this report.",
    values,
  };
}

/** Save the values the patient checked. Values already saved from this report are skipped. */
export async function saveReportValues(
  db: PrismaClient,
  userId: string,
  recordId: string,
  input: { takenOn?: unknown; values?: unknown },
  now = new Date(),
) {
  const row = await db.healthRecord.findUnique({
    where: { id: recordId },
    select: { ownerUserId: true, familyMemberId: true },
  });
  if (!row || row.ownerUserId !== userId)
    throw new AuthorizationError("NOT_FOUND", "Record not found.", 404);
  const list = Array.isArray(input.values) ? input.values.slice(0, 20) : [];
  if (!list.length)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Pick at least one value to save.",
      400,
    );
  const done = new Set(
    (
      await db.labValue.findMany({
        where: { recordId },
        select: { test: true },
      })
    ).map((v) => v.test),
  );
  const saved: string[] = [];
  for (const v of list as Array<{ test?: unknown; value?: unknown }>) {
    const test = String(v.test ?? "");
    if (done.has(test)) continue;
    const r = await addLabValue(
      db,
      userId,
      {
        test,
        value: v.value,
        takenOn: input.takenOn,
        familyMemberId: row.familyMemberId,
        recordId,
      },
      now,
    );
    done.add(test);
    saved.push(r.id);
  }
  return { saved: saved.length };
}
