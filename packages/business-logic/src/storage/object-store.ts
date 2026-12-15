import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
};

/**
 * Local disk store for development. R2/S3 can replace this behind the same
 * interface when credentials are configured (Phase 12 / infra).
 */
export class LocalObjectStore implements ObjectStore {
  constructor(private readonly rootDir: string) {}

  async put(input: {
    folder: string;
    fileName: string;
    contentType: string;
    body: Buffer;
  }): Promise<StoredObject> {
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const hash = createHash("sha256").update(input.body).digest("hex").slice(0, 12);
    const objectKey = path.posix.join(
      input.folder,
      `${Date.now()}-${hash}-${randomUUID().slice(0, 8)}-${safeName}`,
    );
    const fullPath = path.join(this.rootDir, objectKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.body);
    return {
      objectKey,
      sizeBytes: input.body.byteLength,
      contentType: input.contentType,
    };
  }

  async get(objectKey: string): Promise<Buffer> {
    const fullPath = path.join(this.rootDir, objectKey);
    return readFile(fullPath);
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
