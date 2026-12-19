import { createHash, randomUUID } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";
import { getObjectStore, type ObjectStore, type StoredObject } from "./object-store";

/**
 * Where patients' reports and prescriptions (health-record files) are kept.
 *
 * Admin → Settings → Storage picks "Local disk" (default) or an S3-compatible
 * bucket (AWS S3, Cloudflare R2, Wasabi, DigitalOcean Spaces, MinIO), with
 * one folder for reports and one for prescriptions. Keys written to S3 start
 * with `s3:` so files saved before a switch still open from where they live.
 */

export type StorageConfig = {
  provider: "local" | "s3";
  bucket: string | null;
  region: string;
  endpoint: string | null;
  accessKeyId: string | null;
  secretAccessKey: string | null;
  forcePathStyle: boolean;
  reportsFolder: string;
  prescriptionsFolder: string;
  otherFolder: string;
};

export const DEFAULT_FOLDERS = {
  reports: "reports",
  prescriptions: "prescriptions",
  other: "records",
} as const;

const S3_PREFIX = "s3:";

/** Folder names: letters, digits, - _ . and inner slashes; no leading/trailing slash, no "..". */
export function cleanStorageFolder(raw: string | null | undefined, fallback: string): string {
  const v = (raw ?? "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+|\/+$/g, "");
  if (!v || v.split("/").some((p) => p === ".." || p === "." || !/^[A-Za-z0-9._-]+$/.test(p))) return fallback;
  return v.slice(0, 120);
}

/** Validation message for a storage setting, or null when fine. */
export function validateStorageSetting(key: string, value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (key.endsWith("_folder") && cleanStorageFolder(v, "") !== v.replace(/^\/+|\/+$/g, "")) {
    return "Use letters, numbers, - _ . and / only (for example reports or docbook/reports).";
  }
  if (key === "storage.s3_bucket" && !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(v)) {
    return "Bucket names are 3–63 lowercase letters, numbers, dots or hyphens.";
  }
  if (key === "storage.s3_endpoint") {
    try {
      const u = new URL(v);
      if (u.protocol !== "https:" && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return "Use a https:// endpoint.";
    } catch {
      return "Enter a full URL, for example https://<account>.r2.cloudflarestorage.com";
    }
  }
  return null;
}

export async function getStorageConfig(db: PrismaClient): Promise<StorageConfig> {
  const get = async (key: string, env?: string) => (await getSystemSetting(db, key, env)).value;
  const [provider, bucket, region, endpoint, keyId, secret, pathStyle, reports, rx, other] = await Promise.all([
    get("storage.provider", "STORAGE_PROVIDER"),
    get("storage.s3_bucket", "S3_BUCKET"),
    get("storage.s3_region", "S3_REGION"),
    get("storage.s3_endpoint", "S3_ENDPOINT"),
    get("storage.s3_access_key_id", "S3_ACCESS_KEY_ID"),
    get("storage.s3_secret_access_key", "S3_SECRET_ACCESS_KEY"),
    get("storage.s3_force_path_style", "S3_FORCE_PATH_STYLE"),
    get("storage.reports_folder"),
    get("storage.prescriptions_folder"),
    get("storage.other_folder"),
  ]);
  return {
    provider: provider === "s3" ? "s3" : "local",
    bucket,
    region: region || "ap-south-1",
    endpoint,
    accessKeyId: keyId,
    secretAccessKey: secret,
    forcePathStyle: pathStyle === "true",
    reportsFolder: cleanStorageFolder(reports, DEFAULT_FOLDERS.reports),
    prescriptionsFolder: cleanStorageFolder(rx, DEFAULT_FOLDERS.prescriptions),
    otherFolder: cleanStorageFolder(other, DEFAULT_FOLDERS.other),
  };
}

/** Which folder a record kind goes in. */
export function folderForKind(cfg: StorageConfig, kind: string): string {
  if (kind === "prescription") return cfg.prescriptionsFolder;
  if (kind === "lab_report" || kind === "scan" || kind === "discharge") return cfg.reportsFolder;
  return cfg.otherFolder;
}

function missingS3(cfg: StorageConfig): string | null {
  if (!cfg.bucket) return "Bucket name is not set.";
  if (!cfg.accessKeyId || !cfg.secretAccessKey) return "Access key ID and secret access key are needed.";
  return null;
}

type S3Bits = typeof import("@aws-sdk/client-s3");
let sdk: Promise<S3Bits> | undefined;
const loadSdk = () => (sdk ??= import("@aws-sdk/client-s3"));

const clients = new Map<string, InstanceType<S3Bits["S3Client"]>>();
async function clientFor(cfg: StorageConfig) {
  const { S3Client } = await loadSdk();
  const id = [cfg.region, cfg.endpoint, cfg.accessKeyId, cfg.secretAccessKey, cfg.forcePathStyle].join("|");
  const hit = clients.get(id);
  if (hit) return hit;
  clients.clear();
  const c = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint ?? undefined,
    forcePathStyle: cfg.forcePathStyle,
    credentials: { accessKeyId: cfg.accessKeyId!, secretAccessKey: cfg.secretAccessKey! },
  });
  clients.set(id, c);
  return c;
}

/** S3-compatible bucket behind the ObjectStore interface. Keys look like `s3:<bucket>/<path>`. */
export class S3ObjectStore implements ObjectStore {
  constructor(private readonly cfg: StorageConfig) {}

  private split(objectKey: string): { bucket: string; key: string } {
    const rest = objectKey.slice(S3_PREFIX.length);
    const i = rest.indexOf("/");
    if (!objectKey.startsWith(S3_PREFIX) || i <= 0) throw new Error("Invalid object key.");
    return { bucket: rest.slice(0, i), key: rest.slice(i + 1) };
  }

  async put(input: { folder: string; fileName: string; contentType: string; body: Buffer }): Promise<StoredObject> {
    const { PutObjectCommand } = await loadSdk();
    const folder = cleanStorageFolder(input.folder, DEFAULT_FOLDERS.other);
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const hash = createHash("sha256").update(input.body).digest("hex").slice(0, 12);
    const key = `${folder}/${Date.now()}-${hash}-${randomUUID().slice(0, 8)}-${safeName}`;
    const client = await clientFor(this.cfg);
    await client.send(
      new PutObjectCommand({
        Bucket: this.cfg.bucket!,
        Key: key,
        Body: input.body,
        ContentType: input.contentType,
        // AWS encrypts at rest; other providers encrypt by default and some reject this header.
        ...(this.cfg.endpoint ? {} : { ServerSideEncryption: "AES256" as const }),
      }),
    );
    return { objectKey: `${S3_PREFIX}${this.cfg.bucket}/${key}`, sizeBytes: input.body.byteLength, contentType: input.contentType };
  }

  async get(objectKey: string): Promise<Buffer> {
    const { GetObjectCommand } = await loadSdk();
    const { bucket, key } = this.split(objectKey);
    const out = await (await clientFor(this.cfg)).send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const bytes = await out.Body?.transformToByteArray();
    if (!bytes) throw new Error("Empty object.");
    return Buffer.from(bytes);
  }

  async delete(objectKey: string): Promise<void> {
    const { DeleteObjectCommand } = await loadSdk();
    const { bucket, key } = this.split(objectKey);
    await (await clientFor(this.cfg)).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
}

/** Store for new health-record files plus the folder for this kind. */
export async function recordStoreForUpload(
  db: PrismaClient,
  kind: string,
): Promise<{ store: ObjectStore; folder: string }> {
  const cfg = await getStorageConfig(db);
  const folder = folderForKind(cfg, kind);
  if (cfg.provider === "s3" && !missingS3(cfg)) return { store: new S3ObjectStore(cfg), folder };
  return { store: getObjectStore(), folder };
}

/** Store that holds an existing file, by its key. */
export async function recordStoreForKey(db: PrismaClient, objectKey: string): Promise<ObjectStore> {
  if (!objectKey.startsWith(S3_PREFIX)) return getObjectStore();
  const cfg = await getStorageConfig(db);
  const problem = missingS3(cfg);
  if (problem) throw new Error(`This file is in S3 but storage settings are incomplete: ${problem}`);
  return new S3ObjectStore(cfg);
}

/** Admin "Test" button: write, read back and delete a tiny file in each folder. */
export async function testStorage(db: PrismaClient): Promise<{ ok: boolean; latencyMs: number; providerMessage: string }> {
  const started = Date.now();
  const cfg = await getStorageConfig(db);
  const done = (ok: boolean, providerMessage: string) => ({ ok, latencyMs: Date.now() - started, providerMessage });
  if (cfg.provider !== "s3") {
    return done(true, `Local disk. Reports go to ${cfg.reportsFolder}/, prescriptions to ${cfg.prescriptionsFolder}/.`);
  }
  const problem = missingS3(cfg);
  if (problem) return done(false, problem);
  const store = new S3ObjectStore(cfg);
  try {
    for (const folder of [cfg.reportsFolder, cfg.prescriptionsFolder]) {
      const body = Buffer.from(`docbook storage check ${new Date().toISOString()}`);
      const saved = await store.put({ folder: `${folder}/_docbook-check`, fileName: "check.txt", contentType: "text/plain", body });
      const back = await store.get(saved.objectKey);
      await store.delete(saved.objectKey);
      if (!back.equals(body)) return done(false, `Read-back mismatch in ${folder}/.`);
    }
    return done(true, `Bucket ${cfg.bucket} works: wrote, read and deleted a test file in ${cfg.reportsFolder}/ and ${cfg.prescriptionsFolder}/.`);
  } catch (error) {
    const e = error as { name?: string; message?: string; $metadata?: { httpStatusCode?: number } };
    const status = e.$metadata?.httpStatusCode;
    const hint =
      e.name === "NoSuchBucket"
        ? "Bucket not found: check the name and region."
        : status === 403 || e.name === "AccessDenied" || e.name === "InvalidAccessKeyId" || e.name === "SignatureDoesNotMatch"
          ? "Access denied: check the keys and that they allow s3:PutObject, s3:GetObject and s3:DeleteObject on this bucket."
          : e.name === "PermanentRedirect" || status === 301
            ? "Wrong region for this bucket."
            : (e.message ?? "Could not reach the bucket.").slice(0, 200);
    return done(false, hint);
  }
}
