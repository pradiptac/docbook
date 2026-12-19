import { describe, expect, it } from "vitest";
import {
  cleanStorageFolder,
  folderForKind,
  validateStorageSetting,
  type StorageConfig,
} from "./record-store";

const cfg: StorageConfig = {
  provider: "s3",
  bucket: "b",
  region: "ap-south-1",
  endpoint: null,
  accessKeyId: "k",
  secretAccessKey: "s",
  forcePathStyle: false,
  reportsFolder: "reports",
  prescriptionsFolder: "rx/2026",
  otherFolder: "records",
};

describe("record storage", () => {
  it("cleans folder names and rejects traversal", () => {
    expect(cleanStorageFolder(" /docbook//reports/ ", "x")).toBe("docbook/reports");
    expect(cleanStorageFolder("../etc", "x")).toBe("x");
    expect(cleanStorageFolder("a b", "x")).toBe("x");
    expect(cleanStorageFolder("", "x")).toBe("x");
  });

  it("sends each record kind to its folder", () => {
    expect(folderForKind(cfg, "prescription")).toBe("rx/2026");
    expect(folderForKind(cfg, "lab_report")).toBe("reports");
    expect(folderForKind(cfg, "scan")).toBe("reports");
    expect(folderForKind(cfg, "bill")).toBe("records");
  });

  it("validates bucket, endpoint and folder values", () => {
    expect(validateStorageSetting("storage.s3_bucket", "my-bucket")).toBeNull();
    expect(validateStorageSetting("storage.s3_bucket", "My_Bucket")).toMatch(/lowercase/);
    expect(validateStorageSetting("storage.s3_endpoint", "http://example.com")).toMatch(/https/);
    expect(validateStorageSetting("storage.s3_endpoint", "https://acc.r2.cloudflarestorage.com")).toBeNull();
    expect(validateStorageSetting("storage.reports_folder", "docbook/reports")).toBeNull();
    expect(validateStorageSetting("storage.reports_folder", "../x")).toMatch(/letters/);
  });
});
