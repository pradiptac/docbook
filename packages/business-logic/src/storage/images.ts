import sharp from "sharp";
import { AuthorizationError } from "../authz/permissions";

export const IMAGE_MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const IMAGE_MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
export const IMAGE_MAX_DIMENSION = 8000;

export type SniffedImageType = "image/png" | "image/jpeg" | "image/webp";

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIG = Buffer.from([0xff, 0xd8, 0xff]);
const WEBP_RIFF = Buffer.from("RIFF");
const WEBP_WEBP = Buffer.from("WEBP");
const GIF_SIG_87 = Buffer.from("GIF87a");
const GIF_SIG_89 = Buffer.from("GIF89a");
const PDF_SIG = Buffer.from("%PDF");
const SVG_MARKERS = ["<svg", "<?xml"] as const;

/**
 * Magic-byte sniff for platform image assets. Accepts PNG / JPEG / WebP only.
 * Rejects SVG, GIF, PDF, and anything whose declared type does not match bytes.
 */
export function sniffImageMime(body: Buffer): SniffedImageType {
  if (!body || body.byteLength === 0) {
    throw new AuthorizationError(
      "INVALID_FILE",
      "Empty file is not a valid image.",
      400,
    );
  }

  if (
    body.byteLength >= 6 &&
    (body.subarray(0, 6).equals(GIF_SIG_87) ||
      body.subarray(0, 6).equals(GIF_SIG_89))
  ) {
    throw new AuthorizationError(
      "INVALID_FILE_TYPE",
      "GIF images are not allowed for branding assets.",
      400,
    );
  }

  if (body.byteLength >= 4 && body.subarray(0, 4).equals(PDF_SIG)) {
    throw new AuthorizationError(
      "INVALID_FILE_TYPE",
      "PDF files are not allowed for image assets.",
      400,
    );
  }

  const head = body.subarray(0, Math.min(body.byteLength, 512)).toString("utf8");
  const lower = head.toLowerCase();
  if (SVG_MARKERS.some((m) => lower.includes(m))) {
    throw new AuthorizationError(
      "INVALID_FILE_TYPE",
      "SVG images are not allowed for branding assets.",
      400,
    );
  }

  if (body.byteLength >= 8 && body.subarray(0, 8).equals(PNG_SIG)) {
    return "image/png";
  }
  if (body.byteLength >= 3 && body.subarray(0, 3).equals(JPEG_SIG)) {
    return "image/jpeg";
  }
  if (
    body.byteLength >= 12 &&
    body.subarray(0, 4).equals(WEBP_RIFF) &&
    body.subarray(8, 12).equals(WEBP_WEBP)
  ) {
    return "image/webp";
  }

  throw new AuthorizationError(
    "INVALID_FILE_TYPE",
    "Only PNG, JPEG, or WebP images are allowed.",
    400,
  );
}

export type ProcessedImage = {
  body: Buffer;
  contentType: SniffedImageType;
  width: number;
  height: number;
};

export type ProcessImageOptions = {
  /** Max edge length after EXIF rotate (default 2048). */
  maxEdge?: number;
  /** Prefer PNG for logos with transparency; default keeps sniffed type. */
  forceFormat?: SniffedImageType;
};

/**
 * Validate magic bytes, EXIF-rotate, resize within limits, strip metadata,
 * and re-encode. Input ≤10MB; output ≤2MB; dimensions >8000×8000 rejected.
 */
export async function processImageUpload(
  input: Buffer,
  opts: ProcessImageOptions = {},
): Promise<ProcessedImage> {
  if (input.byteLength > IMAGE_MAX_INPUT_BYTES) {
    throw new AuthorizationError(
      "INVALID_FILE_SIZE",
      "Image must be 10MB or smaller.",
      400,
    );
  }

  const sniffed = sniffImageMime(input);
  const maxEdge = opts.maxEdge ?? 2048;
  const format = opts.forceFormat ?? sniffed;

  let pipeline = sharp(input, {
    failOn: "error",
    limitInputPixels: IMAGE_MAX_DIMENSION * IMAGE_MAX_DIMENSION,
  }).rotate();

  const meta = await pipeline.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (
    width > IMAGE_MAX_DIMENSION ||
    height > IMAGE_MAX_DIMENSION ||
    width * height > IMAGE_MAX_DIMENSION * IMAGE_MAX_DIMENSION
  ) {
    throw new AuthorizationError(
      "INVALID_IMAGE_DIMENSIONS",
      "Image dimensions must be 8000×8000 or smaller.",
      400,
    );
  }

  pipeline = sharp(input, {
    failOn: "error",
    limitInputPixels: IMAGE_MAX_DIMENSION * IMAGE_MAX_DIMENSION,
  })
    .rotate()
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    });

  if (format === "image/png") {
    pipeline = pipeline.png({ compressionLevel: 9, palette: false });
  } else if (format === "image/webp") {
    pipeline = pipeline.webp({ quality: 85, effort: 4 });
  } else {
    pipeline = pipeline.jpeg({ quality: 85, mozjpeg: true });
  }

  // Strip EXIF / ICC / XMP by omitting withMetadata.
  let body = await pipeline.toBuffer({ resolveWithObject: false });

  if (body.byteLength > IMAGE_MAX_OUTPUT_BYTES) {
    // Re-encode more aggressively (WebP/JPEG) when PNG/WebP is still too large.
    if (format === "image/png") {
      body = await sharp(body)
        .webp({ quality: 80, effort: 5 })
        .toBuffer();
      if (body.byteLength > IMAGE_MAX_OUTPUT_BYTES) {
        throw new AuthorizationError(
          "INVALID_FILE_SIZE",
          "Processed image exceeds 2MB. Try a smaller crop.",
          400,
        );
      }
      const outMeta = await sharp(body).metadata();
      return {
        body,
        contentType: "image/webp",
        width: outMeta.width ?? 0,
        height: outMeta.height ?? 0,
      };
    }

    body = await sharp(body)
      .jpeg({ quality: 70, mozjpeg: true })
      .toBuffer();
    if (body.byteLength > IMAGE_MAX_OUTPUT_BYTES) {
      throw new AuthorizationError(
        "INVALID_FILE_SIZE",
        "Processed image exceeds 2MB. Try a smaller crop.",
        400,
      );
    }
    const outMeta = await sharp(body).metadata();
    return {
      body,
      contentType: "image/jpeg",
      width: outMeta.width ?? 0,
      height: outMeta.height ?? 0,
    };
  }

  const outMeta = await sharp(body).metadata();
  return {
    body,
    contentType: format,
    width: outMeta.width ?? 0,
    height: outMeta.height ?? 0,
  };
}
