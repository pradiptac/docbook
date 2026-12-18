import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@docbook/database";
import {
  getPlatformBranding,
  isBrandingAssetKind,
  removeBrandingAsset,
  uploadBrandingAsset,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

function revalidateBrandingSurfaces() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
}

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const branding = await getPlatformBranding(prisma);
    return Response.json(
      {
        logoUrl: branding.logoUrl,
        logoDarkUrl: branding.logoDarkUrl,
        faviconUrl: branding.faviconUrl,
        ogImageUrl: branding.ogImageUrl,
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const form = await request.formData().catch(() => null);
  if (!form) {
    return Response.json(
      { code: "INVALID_FORM", message: "Expected multipart form data." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const kindRaw = String(form.get("kind") ?? "");
  if (!isBrandingAssetKind(kindRaw)) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "kind must be logo, logo_dark, favicon, or og_image.",
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "file is required." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadBrandingAsset(prisma, {
      kind: kindRaw,
      fileName: file.name || `${kindRaw}.png`,
      body: buffer,
      actorId: authz.userId,
    });
    revalidateBrandingSurfaces();
    return Response.json(result, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const url = new URL(request.url);
  const kindRaw =
    url.searchParams.get("kind") ??
    String((await request.json().catch(() => null))?.kind ?? "");

  if (!isBrandingAssetKind(kindRaw)) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "kind must be logo, logo_dark, favicon, or og_image.",
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    await removeBrandingAsset(prisma, {
      kind: kindRaw,
      actorId: authz.userId,
    });
    revalidateBrandingSurfaces();
    return Response.json(
      { ok: true, kind: kindRaw },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
