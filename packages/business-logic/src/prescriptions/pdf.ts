import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import sharp from "sharp";
import { formatIstDate, formatIstDateTime } from "../utils/date-format";
import type { RxSnapshot } from "./esign";

/**
 * A4 prescription PDF on the clinic's or the doctor's letterhead, with the
 * verify QR and the doctor's signature. Uses the standard Helvetica fonts, so
 * text is limited to Latin characters (others print as "?").
 */

export type RxPdfImages = {
  logo?: Buffer | null;
  signature?: Buffer | null;
  /** QR code image (PNG) for the verify URL. */
  qr?: Buffer | null;
};

const W = 595.28;
const H = 841.89;
const M = 40;
const INK = rgb(0.11, 0.13, 0.16);
const MUTED = rgb(0.42, 0.45, 0.5);
const LINE = rgb(0.86, 0.88, 0.9);
const SOFT = rgb(0.95, 0.97, 0.97);

// Characters WinAnsi can encode beyond Latin-1.
const WIN_EXTRA = new Set("–—‘’“”•…€™ŠšŒœŽžŸ‚„†‡ˆ‰‹›˜".split(""));

export function pdfSafe(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/₹/g, "Rs.")
    .replace(/[\u2212]/g, "-")
    .replace(/\r/g, "")
    .replace(/\t/g, " ")
    .split("")
    .map((ch) =>
      ch === "\n" ||
      (ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) <= 255) ||
      WIN_EXTRA.has(ch)
        ? ch
        : "?",
    )
    .join("");
}

function hexColor(hex: string | null | undefined): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return rgb(0.06, 0.46, 0.43); // calm teal
  const n = parseInt(m[1]!, 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function wrap(
  text: string,
  font: PDFFont,
  size: number,
  width: number,
): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) <= width) line = test;
      else {
        if (line) out.push(line);
        // Break a single over-long word.
        let word = w;
        while (font.widthOfTextAtSize(word, size) > width && word.length > 1) {
          let cut = word.length - 1;
          while (
            cut > 1 &&
            font.widthOfTextAtSize(word.slice(0, cut), size) > width
          )
            cut--;
          out.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

async function embedImage(
  doc: PDFDocument,
  buf: Buffer | null | undefined,
): Promise<PDFImage | null> {
  if (!buf?.byteLength) return null;
  try {
    const png = await sharp(buf).png().toBuffer();
    return await doc.embedPng(png);
  } catch {
    return null;
  }
}

const VITAL_LABEL: Record<string, string> = {
  bp: "BP",
  pulse: "Pulse",
  temp: "Temp",
  spo2: "SpO2",
  weight: "Weight",
  sugar: "Sugar",
};

const VITAL_UNIT: Record<string, string> = {
  temp: " °F",
  spo2: "%",
  weight: " kg",
  pulse: "/min",
};

const MODALITY: Record<string, string> = {
  IN_PERSON: "In-person visit",
  TELEMEDICINE: "Online consultation",
  HOME_VISIT: "Home visit",
};

export async function renderPrescriptionPdf(
  s: RxSnapshot,
  images: RxPdfImages = {},
  opts: {
    verifyUrl?: string | null;
    replaced?: boolean;
    /** Print a certificate (title and statement) in place of the prescription body. */
    certificate?: { title: string; statement: string; remarks: string | null };
  } = {},
): Promise<Buffer> {
  const cert = opts.certificate ?? null;
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(`${cert ? cert.title : "Prescription"} ${s.rxNumber ?? ""} - ${s.patient.name}`));
  doc.setAuthor(pdfSafe(s.doctor.name));
  doc.setCreator("Docbook");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const accent = hexColor(s.letterhead.color);
  const [logo, signature, qr] = await Promise.all([
    embedImage(doc, images.logo),
    embedImage(doc, images.signature),
    embedImage(doc, images.qr),
  ]);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const text = (
    t: string,
    x: number,
    yy: number,
    size: number,
    font = regular,
    color = INK,
  ) => page.drawText(pdfSafe(t), { x, y: yy, size, font, color });
  const rightText = (
    t: string,
    xr: number,
    yy: number,
    size: number,
    font = regular,
    color = INK,
  ) =>
    text(
      t,
      xr - font.widthOfTextAtSize(pdfSafe(t), size),
      yy,
      size,
      font,
      color,
    );
  const hr = (yy: number, color = LINE) =>
    page.drawLine({
      start: { x: M, y: yy },
      end: { x: W - M, y: yy },
      thickness: 0.7,
      color,
    });

  /* ---------- letterhead ---------- */
  const header = () => {
    page = doc.addPage([W, H]);
    pages.push(page);
    page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: accent });
    let top = H - 34;
    let x = M;
    if (logo) {
      const scale = Math.min(46 / logo.width, 46 / logo.height);
      const w = logo.width * scale;
      const h = logo.height * scale;
      page.drawImage(logo, { x: M, y: top - h + 12, width: w, height: h });
      x = M + w + 12;
    }
    const lh = s.letterhead;
    const colRight = W - M;
    const leftWidth =
      (lh.kind === "clinic" ? colRight - 190 : colRight - 160) - x;
    text(lh.title, x, top, 17, bold, accent);
    let ly = top - 15;
    const leftLines: Array<[string, PDFFont, number, RGB]> = [];
    if (lh.kind === "doctor") {
      if (s.doctor.qualifications)
        leftLines.push([s.doctor.qualifications, bold, 9.5, INK]);
      if (s.doctor.specialities)
        leftLines.push([s.doctor.specialities, regular, 9, MUTED]);
      if (s.doctor.registration)
        leftLines.push([s.doctor.registration, regular, 8.5, MUTED]);
    }
    if (lh.tagline) leftLines.push([lh.tagline, regular, 9, MUTED]);
    if (lh.address) leftLines.push([lh.address, regular, 8.5, MUTED]);
    const contact = [lh.phone ? `Phone ${lh.phone}` : null, lh.email]
      .filter(Boolean)
      .join("  ·  ");
    if (contact) leftLines.push([contact, regular, 8.5, MUTED]);
    for (const [t, f, size, c] of leftLines) {
      for (const l of wrap(t, f, size, leftWidth).slice(0, 2)) {
        text(l, x, ly, size, f, c);
        ly -= size + 3;
      }
    }
    // Right column: the doctor on a clinic letterhead, else the RX number.
    let ry = top;
    if (lh.kind === "clinic") {
      rightText(s.doctor.name, colRight, ry, 11.5, bold);
      ry -= 14;
      for (const t of [
        s.doctor.qualifications,
        s.doctor.specialities,
        s.doctor.registration,
      ]) {
        if (!t) continue;
        for (const l of wrap(t, regular, 8.5, 180).slice(0, 2)) {
          rightText(l, colRight, ry, 8.5, regular, MUTED);
          ry -= 11;
        }
      }
    } else {
      rightText(cert ? "CERTIFICATE" : "PRESCRIPTION", colRight, ry, 9, bold, accent);
      ry -= 13;
      if (s.rxNumber) {
        rightText(s.rxNumber, colRight, ry, 10, bold);
        ry -= 12;
      }
    }
    y = Math.min(ly, ry) - 8;
    hr(y, accent);
    y -= 16;
  };

  const ensure = (need: number) => {
    if (y - need < 150) {
      header();
      text(cert ? "Certificate continued" : "Prescription continued", M, y, 8.5, regular, MUTED);
      y -= 16;
    }
  };

  header();

  /* ---------- patient row ---------- */
  page.drawRectangle({
    x: M,
    y: y - 34,
    width: W - 2 * M,
    height: 42,
    color: SOFT,
    borderColor: LINE,
    borderWidth: 0.6,
  });
  const cells: Array<[string, string]> = [
    [
      "Patient",
      `${s.patient.name}${s.patient.age != null ? `, ${s.patient.age} yrs` : ""}`,
    ],
    ["Date", formatIstDate(s.visit.date)],
    ["Visit", MODALITY[s.visit.modality] ?? s.visit.modality],
    [
      s.letterhead.kind === "clinic" ? (cert ? "Cert. no." : "RX no.") : "Place",
      (s.letterhead.kind === "clinic" ? s.rxNumber : s.visit.place) ?? "-",
    ],
  ];
  const cw = (W - 2 * M - 20) / cells.length;
  cells.forEach(([label, value], i) => {
    const cx = M + 10 + i * cw;
    text(label, cx, y - 6, 7.5, regular, MUTED);
    const v = wrap(value, bold, 9.5, cw - 8)[0] ?? "";
    text(v, cx, y - 20, 9.5, bold);
  });
  if (s.patient.bookedBy)
    text(`Booked by ${s.patient.bookedBy}`, M + 10, y - 31, 7, regular, MUTED);
  y -= 52;

  /* ---------- clinical summary ---------- */
  const section = (
    label: string,
    body: string | null | undefined,
    size = 9.5,
  ) => {
    if (!body?.trim()) return;
    const lines = wrap(body, regular, size, W - 2 * M - 96);
    ensure(lines.length * (size + 4) + 6);
    text(label, M, y, 8, bold, MUTED);
    for (const l of lines) {
      text(l, M + 96, y, size);
      y -= size + 4;
    }
    y -= 4;
  };
  if (cert) {
    y -= 18;
    const tw = bold.widthOfTextAtSize(pdfSafe(cert.title), 17);
    text(cert.title, (W - tw) / 2, y, 17, bold, accent);
    y -= 34;
    for (const l of wrap(cert.statement, regular, 11.5, W - 2 * M)) {
      ensure(20);
      text(l, M, y, 11.5);
      y -= 19;
    }
    y -= 10;
    section("Remarks", cert.remarks);
  }
  const safetyLine = [
    s.patient.allergies?.length ? `Allergies: ${s.patient.allergies.join(", ")}` : null,
    s.patient.pregnancy === "pregnant" ? "Pregnant" : s.patient.pregnancy === "breastfeeding" ? "Breastfeeding" : null,
    s.patient.weightKg ? `Weight ${s.patient.weightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (!cert) {
  section("Safety", safetyLine || null);
  section("Complaints", s.complaints);
  const vit = Object.entries(s.vitals ?? {})
    .filter(([, v]) => String(v ?? "").trim())
    .map(([k, v]) => {
      const val = String(v).trim();
      const unit = /^[\d.]+$/.test(val) ? (VITAL_UNIT[k] ?? "") : "";
      return `${VITAL_LABEL[k] ?? k.charAt(0).toUpperCase() + k.slice(1)} ${val}${unit}`;
    })
    .join("   ·   ");
  section("Vitals", vit);
  section("Diagnosis", s.diagnosis);

  /* ---------- medicines ---------- */
  ensure(60);
  y -= 6;
  text("Rx", M, y - 4, 22, bold, accent);
  y -= 12;
  const cols = {
    no: M,
    med: M + 20,
    dose: M + 268,
    days: M + 400,
    qty: M + 462,
  };
  const headY = y - 14;
  page.drawRectangle({
    x: M,
    y: headY - 5,
    width: W - 2 * M,
    height: 18,
    color: SOFT,
  });
  text("#", cols.no + 4, headY, 8, bold, MUTED);
  text("Medicine", cols.med, headY, 8, bold, MUTED);
  text("Dose (morning-noon-night)", cols.dose, headY, 8, bold, MUTED);
  text("Duration", cols.days, headY, 8, bold, MUTED);
  text("Quantity", cols.qty, headY, 8, bold, MUTED);
  y = headY - 18;

  s.items.forEach((it, idx) => {
    const name = [it.form, it.medicineName, it.strength]
      .filter(Boolean)
      .join(" ");
    const nameLines = wrap(name, bold, 10, cols.dose - cols.med - 10);
    const sub = [
      it.genericName &&
      it.genericName.toLowerCase() !== it.medicineName.toLowerCase()
        ? it.genericName
        : null,
      it.route,
    ]
      .filter(Boolean)
      .join(" · ");
    const subLines = sub
      ? wrap(sub, regular, 8, cols.dose - cols.med - 10)
      : [];
    const instr = it.instructions
      ? wrap(it.instructions, regular, 8, W - M - cols.med)
      : [];
    const doseLines = wrap(
      [it.frequency, it.timing].filter(Boolean).join("\n"),
      regular,
      9.5,
      cols.days - cols.dose - 8,
    );
    const rowH =
      Math.max(
        nameLines.length * 13 + subLines.length * 10,
        doseLines.length * 12,
      ) +
      instr.length * 10 +
      8;
    ensure(rowH + 4);
    let ry = y;
    text(String(idx + 1), cols.no + 4, ry, 9.5, bold, MUTED);
    for (const l of nameLines) {
      text(l, cols.med, ry, 10, bold);
      ry -= 13;
    }
    for (const l of subLines) {
      text(l, cols.med, ry, 8, regular, MUTED);
      ry -= 10;
    }
    let dy = y;
    for (const l of doseLines) {
      text(l, cols.dose, dy, 9.5);
      dy -= 12;
    }
    text(
      wrap(it.duration, regular, 9.5, cols.qty - cols.days - 6)[0] ?? "",
      cols.days,
      y,
      9.5,
    );
    text(
      wrap(it.quantity ?? "", regular, 9, W - M - cols.qty)[0] ?? "",
      cols.qty,
      y,
      9,
    );
    let iy = Math.min(ry, dy);
    for (const l of instr) {
      text(l, cols.med, iy, 8, regular, MUTED);
      iy -= 10;
    }
    y = iy - 6;
    hr(y + 2);
    y -= 8;
  });

  /* ---------- advice ---------- */
  y -= 4;
  section("Tests advised", s.testsAdvised);
  section("Advice", s.advice);
  section("Notes", s.notes);
  if (s.followUpDate)
    section("Follow-up", `On ${formatIstDate(`${s.followUpDate}T06:00:00Z`)}`);
  }

  /* ---------- signature + verify (always on the last page) ---------- */
  ensure(120);
  const baseY = 70;
  // Verify block, left.
  if (qr && s.verifyCode) {
    page.drawImage(qr, { x: M, y: baseY, width: 74, height: 74 });
    text("Scan to verify", M + 84, baseY + 58, 9, bold);
    text(`Code ${s.verifyCode}`, M + 84, baseY + 45, 8.5, regular, MUTED);
    if (s.rxNumber)
      text(
        cert ? s.rxNumber : `${s.rxNumber} · version ${s.version}`,
        M + 84,
        baseY + 33,
        8.5,
        regular,
        MUTED,
      );
    if (opts.replaced)
      text(
        cert ? "This certificate was withdrawn" : "This version was replaced",
        M + 84,
        baseY + 20,
        8.5,
        bold,
        rgb(0.72, 0.36, 0.05),
      );
  } else {
    text(
      "Written before e-signing: no verify code.",
      M,
      baseY + 40,
      8.5,
      regular,
      MUTED,
    );
  }
  // Signature block, right.
  const sx = W - M - 180;
  if (signature) {
    const scale = Math.min(150 / signature.width, 46 / signature.height);
    page.drawImage(signature, {
      x: W - M - signature.width * scale,
      y: baseY + 32,
      width: signature.width * scale,
      height: signature.height * scale,
    });
  }
  page.drawLine({
    start: { x: sx, y: baseY + 28 },
    end: { x: W - M, y: baseY + 28 },
    thickness: 0.6,
    color: MUTED,
  });
  rightText(s.doctor.name, W - M, baseY + 15, 10, bold);
  if (s.doctor.registration)
    rightText(s.doctor.registration, W - M, baseY + 3, 8, regular, MUTED);
  if (s.signedAt)
    rightText(
      `Digitally signed ${formatIstDateTime(s.signedAt)}`,
      W - M,
      baseY - 9,
      8,
      regular,
      MUTED,
    );

  /* ---------- footers ---------- */
  pages.forEach((p, i) => {
    page = p;
    hr(50);
    const left = [
      s.letterhead.footer,
      opts.verifyUrl ? `Verify: ${opts.verifyUrl}` : null,
    ]
      .filter(Boolean)
      .join("   ·   ");
    const lines = wrap(
      left || "Issued through Docbook",
      regular,
      7.5,
      W - 2 * M - 70,
    );
    lines
      .slice(0, 2)
      .forEach((l, k) => text(l, M, 38 - k * 10, 7.5, regular, MUTED));
    rightText(
      `Page ${i + 1} of ${pages.length}`,
      W - M,
      38,
      7.5,
      regular,
      MUTED,
    );
  });

  return Buffer.from(await doc.save());
}
