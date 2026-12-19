import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { authClient } from "./auth-client";

/**
 * Downloads a signed-in file (invoice PDF, health record) into the cache and
 * opens it in the device viewer, falling back to the share sheet.
 */
export async function openSignedFile(url: string, fileName: string, mimeType?: string) {
  const cookie = await authClient.getCookie().catch(() => "");
  if (!cookie) throw new Error("Your session has ended. Please sign in again.");
  const dir = new Directory(Paths.cache, "docbook-files");
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const safe = fileName.replace(/[^\w.-]+/g, "_").slice(0, 80) || "file";
  const target = new File(dir, safe);
  const file = await File.downloadFileAsync(url, target, {
    headers: { Cookie: cookie },
    idempotent: true,
  });
  const type = mimeType ?? file.type ?? undefined;
  try {
    if (await file.canPreview(type ? { mimeType: type } : undefined)) {
      await file.preview({ title: fileName, ...(type ? { mimeType: type } : {}) });
      return;
    }
  } catch {
    // fall through to the share sheet
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: type, dialogTitle: fileName });
    return;
  }
  throw new Error("No app on this device can open this file.");
}

export function extensionFor(contentType: string) {
  if (contentType === "application/pdf") return "pdf";
  if (contentType === "image/jpeg") return "jpg";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  return "bin";
}
