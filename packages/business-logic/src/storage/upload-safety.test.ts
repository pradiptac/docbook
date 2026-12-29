import { deflateSync } from "node:zlib";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { safeUpload } from "./upload-safety";

async function pdf(change?: (doc: PDFDocument) => void | Promise<void>, useObjectStreams = true) {
  const doc = await PDFDocument.create();
  doc.addPage([200, 200]).drawText("HbA1c 5.4 %");
  await change?.(doc);
  return Buffer.from(await doc.save({ useObjectStreams }));
}
const photo = () => sharp({ create: { width: 40, height: 30, channels: 3, background: "#0a8" } });
const code = async (p: Promise<unknown>) =>
  p.then(
    () => "ACCEPTED",
    (e: { code?: string }) => e.code,
  );
const runScript = (doc: PDFDocument) => {
  doc.catalog.set(PDFName.of("OpenAction"), doc.context.obj({ S: "JavaScript", JS: PDFString.of("app.alert(1)") }));
};

describe("safeUpload", () => {
  it("accepts an ordinary report unchanged", async () => {
    for (const packed of [true, false]) {
      const body = await pdf(undefined, packed);
      const out = await safeUpload({ body, fileName: "report.pdf" });
      expect(out.contentType).toBe("application/pdf");
      expect(out.body.equals(body)).toBe(true);
    }
  });

  it("refuses a PDF that runs code, packed or not", async () => {
    expect(await code(safeUpload({ body: await pdf(runScript, false) }))).toBe("UNSAFE_FILE");
    expect(await code(safeUpload({ body: await pdf(runScript, true) }))).toBe("UNSAFE_FILE");
  });

  it("refuses a PDF whose code is hidden behind escaped names", async () => {
    const body = await pdf(runScript, false);
    const hidden = Buffer.from(body.toString("latin1").replace("/JavaScript", "/J#61vaScript").replace("/JS ", "/#4aS "), "latin1");
    expect(await code(safeUpload({ body: hidden }))).toBe("UNSAFE_FILE");
  });

  it("refuses a PDF that carries or starts another file", async () => {
    const attached = await pdf((d) => d.attach(Buffer.from("MZ"), "run.exe", { mimeType: "application/octet-stream" }));
    expect(await code(safeUpload({ body: attached }))).toBe("UNSAFE_FILE");
    const launch = await pdf((d) => {
      d.catalog.set(PDFName.of("OpenAction"), d.context.obj({ S: "Launch", F: PDFString.of("cmd.exe") }));
    });
    expect(await code(safeUpload({ body: launch }))).toBe("UNSAFE_FILE");
    expect(await code(safeUpload({ body: Buffer.concat([await pdf(), Buffer.alloc(9000, 1)]) }))).toBe("UNSAFE_FILE");
  });

  it("refuses files that only pretend to be a PDF or a photo", async () => {
    expect(await code(safeUpload({ body: Buffer.from("%PDF-1.4 <?php system($_GET['c']); ?>") }))).toBe("UNSAFE_FILE");
    expect(await code(safeUpload({ body: Buffer.from("%PDF-1.4 hello") }))).toBe("INVALID_FILE");
    expect(
      await code(safeUpload({ body: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("<script>x</script>")]) })),
    ).toBe("INVALID_FILE");
    expect(await code(safeUpload({ body: Buffer.from("MZ\x90\x00"), fileName: "report.pdf" }))).toBe("INVALID_FILE_TYPE");
    expect(await code(safeUpload({ body: await pdf(), fileName: "report.pdf.exe" }))).toBe("INVALID_FILE_TYPE");
  });

  it("refuses the standard antivirus test file inside a PDF", async () => {
    const body = Buffer.concat([await pdf(), Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*")]);
    expect(await code(safeUpload({ body }))).toBe("UNSAFE_FILE");
  });

  it("does not mistake page content for code", async () => {
    // "/JS " inside a packed page or picture is only data.
    const body = await pdf((d) => {
      d.context.register(d.context.stream(deflateSync(Buffer.from("x")), {}));
      d.context.register(d.context.stream(Buffer.from("noise /JS (x) /Launch noise"), {}));
    }, false);
    expect(await code(safeUpload({ body }))).toBe("ACCEPTED");
  });

  it("draws photos again, dropping hidden code and location data", async () => {
    const clean = await photo()
      .withExif({ IFD0: { Copyright: "secret-place" } })
      .jpeg()
      .toBuffer();
    const out = await safeUpload({ body: Buffer.concat([clean, Buffer.from("<?php evil(); ?>")]), fileName: "photo.jpg" });
    expect(out.contentType).toBe("image/jpeg");
    expect(out.body.includes("evil")).toBe(false);
    expect(out.body.includes("secret-place")).toBe(false);
    expect(await sharp(out.body).metadata()).toMatchObject({ width: 40, height: 30 });
    for (const [type, body] of [
      ["image/png", await photo().png().toBuffer()],
      ["image/webp", await photo().webp().toBuffer()],
    ] as const)
      expect((await safeUpload({ body })).contentType).toBe(type);
  });
});
