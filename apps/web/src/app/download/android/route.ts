import { connection } from "next/server";
import { loadPlatformBranding } from "@/lib/platform-branding";

/**
 * Stable address for the Android app: sends people to the Google Play page
 * when there is one, else to the APK link set in Admin → Settings → General.
 * Share this address (or a QR code of it) so links survive a new APK host.
 */
export async function GET(request: Request) {
  await connection();
  const b = await loadPlatformBranding();
  const target = b.playStoreUrl ?? b.androidApkUrl;
  if (!target) {
    return Response.redirect(new URL("/?app=unavailable", request.url), 302);
  }
  return new Response(null, {
    status: 302,
    headers: { location: target, "cache-control": "no-store" },
  });
}
