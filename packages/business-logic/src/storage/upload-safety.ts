import { inflateSync } from "node:zlib";
import sharp from "sharp";
import { AuthorizationError } from "../authz/permissions";

export type SafeFileType = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

/** File names that say "program" or "web page"; never a report or a photo. */
const PROGRAM_NAME =
  /\.(exe|msi|scr|com|bat|cmd|ps1|vbs|vbe|js|mjs|jse|wsf|hta|jar|apk|dll|sh|php\d?|phtml|phar|asp|aspx|jsp|py|pl|rb|cgi|html?|xhtml|svg|xml|lnk|iso|img|docm|xlsm|pptm|zip|rar|7z)$/i;

/** The standard harmless file every virus scanner is tested with. */
const EICAR = "EICAR-STANDARD-ANTIVIRUS-TEST-FILE";

/** PDF names that run code, start programs, send data out or carry other files. */
const ACTIVE_PDF = /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA|SubmitForm|ImportData)(?![A-Za-z0-9_.#-])/;

const MAX_PIXELS = 120_000_000;
const MAX_INFLATED = 40 * 1024 * 1024;
const TRAILING_ALLOWED = 4096;

const refuse = (message: string, code = "UNSAFE_FILE"): never => {
  throw new AuthorizationError(code, message, 400);
};

const UNSAFE = "This file can't be accepted because it holds hidden code or another file. Upload a plain PDF or a photo.";

/** The type the first bytes claim. A claim only: `safeUpload` does the real check. */
export function sniffRecordMime(body: Buffer): SafeFileType {
  if (body.byteLength >= 4 && body.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (body.byteLength >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff) return "image/jpeg";
  if (body.byteLength >= 8 && body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (body.byteLength >= 12 && body.subarray(0, 4).toString("latin1") === "RIFF" && body.subarray(8, 12).toString("latin1") === "WEBP")
    return "image/webp";
  throw new AuthorizationError("INVALID_FILE_TYPE", "Upload a PDF, JPG, PNG or WebP file.", 400);
}

/**
 * The PDF's own structure as text: everything outside streams, plus unpacked
 * object streams (where newer PDFs keep their objects). Page content and
 * pictures are left out, so random bytes in them can't look like a name.
 */
function pdfStructure(body: Buffer): string {
  const raw = body.toString("latin1");
  const parts: string[] = [];
  let at = 0;
  let inflated = 0;
  const open = /stream\r?\n/g;
  for (;;) {
    open.lastIndex = at;
    const m = open.exec(raw);
    if (!m) break;
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    const before = raw.slice(at, m.index);
    parts.push(before);
    const dict = before.slice(before.lastIndexOf(" obj"));
    if (/\/ObjStm(?![A-Za-z0-9])/.test(unescapeNames(dict))) {
      try {
        const out = inflateSync(body.subarray(start, end), { maxOutputLength: MAX_INFLATED - inflated });
        inflated += out.byteLength;
        parts.push(out.toString("latin1"));
      } catch (err) {
        if ((err as { code?: string }).code === "ERR_BUFFER_TOO_LARGE") refuse(UNSAFE);
        // Locked or oddly packed: the PDF reader below looks inside.
      }
    }
    at = end + "endstream".length;
  }
  parts.push(raw.slice(at));
  return unescapeNames(parts.join("\n"));
}

/** "/J#61vaScript" means "/JavaScript" to a PDF reader. */
const unescapeNames = (s: string) => s.replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));

async function assertPlainPdf(body: Buffer): Promise<void> {
  const lastEnd = body.lastIndexOf("%%EOF");
  if (lastEnd >= 0 && body.byteLength - lastEnd > TRAILING_ALLOWED) refuse(UNSAFE);
  const text = pdfStructure(body);
  if (ACTIVE_PDF.test(text) || /<\?php|<script\b/i.test(text)) refuse(UNSAFE);

  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(body)).catch((err: unknown) =>
    (err as { name?: string })?.name === "PasswordException"
      ? refuse("This PDF is locked with a password. Save a copy without the password, then upload it.", "FILE_LOCKED")
      : refuse("This PDF is damaged or isn't a real PDF. Try another copy.", "INVALID_FILE"),
  );
  try {
    // Also sees inside files that are encrypted but open without a password.
    const [scripts, attachments] = await Promise.all([pdf.getJSActions(), pdf.getAttachments()]);
    const some = (v: unknown) => Boolean(v && (v instanceof Map ? v.size : Object.keys(v).length));
    if (some(scripts) || some(attachments)) refuse(UNSAFE);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Draws the picture again, so only its pixels are kept: no hidden code, no location data. */
async function redraw(body: Buffer, type: Exclude<SafeFileType, "application/pdf">): Promise<Buffer> {
  try {
    const img = sharp(body, { failOn: "error", limitInputPixels: MAX_PIXELS }).rotate();
    if (type === "image/png") return await img.png().toBuffer();
    if (type === "image/webp") return await img.webp({ quality: 92 }).toBuffer();
    return await img.jpeg({ quality: 92 }).toBuffer();
  } catch {
    return refuse("This picture is damaged or isn't a real photo. Try another copy.", "INVALID_FILE");
  }
}

/**
 * Every document or photo a person uploads goes through here before it is
 * stored. The file's own bytes decide the type, never its name or what the
 * browser says. Store the returned `body`, not the one that came in.
 */
export async function safeUpload(input: { body: Buffer; fileName?: string | null }): Promise<{ body: Buffer; contentType: SafeFileType }> {
  if (input.fileName && PROGRAM_NAME.test(input.fileName.trim()))
    refuse("This kind of file isn't allowed. Upload a PDF, or a JPG, PNG or WebP photo.", "INVALID_FILE_TYPE");
  const contentType = sniffRecordMime(input.body);
  if (input.body.includes(EICAR)) refuse(UNSAFE);
  if (contentType === "application/pdf") {
    await assertPlainPdf(input.body);
    return { body: input.body, contentType };
  }
  return { body: await redraw(input.body, contentType), contentType };
}
