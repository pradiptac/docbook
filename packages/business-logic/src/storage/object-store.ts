import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type StoredObject = {
  objectKey: string;
  sizeBytes: number;
  contentType: string;
};

export type ObjectStore = {
  put(input: {
    folder: string;
    fileName: string;
    contentType: string;
    body: Buffer;
  }): Promise<StoredObject>;
  get(objectKey: string): Promise<Buffer>;
  /** Remove an object. Missing keys are ignored (ENOENT-safe). */
  delete(objectKey: string): Promise<void>;
};

/**
 * Local disk store for development. R2/S3 can replace this behind the same
 * interface when credentials are configured (Phase 12 / infra).
 */
export class LocalObjectStore implements ObjectStore {
  constructor(private readonly rootDir: string) {}

  private resolveSafe(objectKey: string): string {
    const normalized = path.posix.normalize(objectKey.replace(/\\/g, "/"));
    if (
      !normalized ||
      normalized === "." ||
      normalized.startsWith("../") ||
      normalized.includes("/../") ||
      path.isAbsolute(normalized) ||
      normalized.startsWith("..")
    ) {
      throw new Error("Invalid object key.");
    }
    const fullPath = path.resolve(this.rootDir, normalized);
    const root = path.resolve(this.rootDir);
    if (fullPath !== root && !fullPath.startsWith(root + path.sep)) {
      throw new Error("Invalid object key.");
    }
    return fullPath;
  }

  async put(input: {
    folder: string;
    fileName: string;
    contentType: string;
    body: Buffer;
  }): Promise<StoredObject> {
    const safeFolder = path.posix
      .normalize(input.folder.replace(/\\/g, "/"))
      .replace(/^(\.\.(\/|$))+/, "");
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const hash = createHash("sha256").update(input.body).digest("hex").slice(0, 12);
    const objectKey = path.posix.join(
      safeFolder,
      `${Date.now()}-${hash}-${randomUUID().slice(0, 8)}-${safeName}`,
    );
    const fullPath = this.resolveSafe(objectKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.body);
    return {
      objectKey,
      sizeBytes: input.body.byteLength,
      contentType: input.contentType,
    };
  }

  async get(objectKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafe(objectKey);
    return readFile(fullPath);
  }

  async delete(objectKey: string): Promise<void> {
    const fullPath = this.resolveSafe(objectKey);
    try {
      await unlink(fullPath);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code)
          : "";
      if (code === "ENOENT") return;
      throw error;
    }
  }
}

let singleton: ObjectStore | undefined;

export function getObjectStore(): ObjectStore {
  if (singleton) return singleton;
  const root =
    process.env.DOCBOOK_UPLOAD_DIR?.trim() ||
    path.join(process.cwd(), ".uploads");
  singleton = new LocalObjectStore(root);
  return singleton;
}

/** Test helper — reset the process-wide store singleton. */
export function resetObjectStoreForTests(): void {
  singleton = undefined;
}
