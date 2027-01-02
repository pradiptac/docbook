import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { authClient } from "./auth-client";

const openedFiles = () => new Directory(Paths.cache, "docbook-files");

/**
 * Deletes the files that were opened from the app: invoices, health records,
 * data copies. Called when the app starts and when somebody signs out.
 */
export function clearOpenedFiles() {
  if (Platform.OS === "web") return;
  try {
    const dir = openedFiles();
    if (dir.exists) dir.delete();
  } catch {
    // The phone clears its cache itself when it needs the room.
  }
}

/**
 * Downloads a signed-in file (invoice PDF, health record) into the cache and
 * opens it in the device viewer, falling back to the share sheet.
 */
export async function openSignedFile(url: string, fileName: string, mimeType?: string) {
  const cookie = await authClient.getCookie().catch(() => "");
  if (!cookie) throw new Error("Your session has ended. Please sign in again.");
  const dir = openedFiles();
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

/** Saves a small text file (a list export) in the cache and opens the share sheet, to keep it or send it on. */
export async function shareTextFile(fileName: string, text: string, mimeType: string) {
  const dir = openedFiles();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, fileName);
  file.create({ overwrite: true });
  file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error("This device can't share files.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}
