import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LocalObjectStore } from "./object-store";

describe("LocalObjectStore", () => {
  it("puts, gets, and deletes objects", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "docbook-uploads-"));
    const store = new LocalObjectStore(root);
    const stored = await store.put({
      folder: "branding/logo",
      fileName: "mark.png",
      contentType: "image/png",
      body: Buffer.from("hello"),
    });
    expect(stored.objectKey).toContain("branding/logo/");
    expect(await store.get(stored.objectKey)).toEqual(Buffer.from("hello"));
    await store.delete(stored.objectKey);
    await expect(store.get(stored.objectKey)).rejects.toMatchObject({
      code: "ENOENT",
    });
  });

  it("delete is ENOENT-safe", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "docbook-uploads-"));
    const store = new LocalObjectStore(root);
    await expect(store.delete("branding/logo/missing.png")).resolves.toBeUndefined();
  });

  it("guards path traversal on get/delete", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "docbook-uploads-"));
    const outside = path.join(root, "..", "outside.txt");
    await writeFile(outside, "secret");
    const store = new LocalObjectStore(root);
    await expect(store.get("../outside.txt")).rejects.toThrow("Invalid object key");
    await expect(store.delete("../outside.txt")).rejects.toThrow(
      "Invalid object key",
    );
  });
});
