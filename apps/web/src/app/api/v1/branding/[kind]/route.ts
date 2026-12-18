import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  isBrandingAssetKind,
  readBrandingAsset,
} from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Ctx = { params: Promise<{ kind: string }> };

/** Public branding assets with long-lived cache + ?v= busting. */
export async function GET(request: Request, ctx: Ctx) {
  await connection();
  const { kind: kindRaw } = await ctx.params;
  if (!isBrandingAssetKind(kindRaw)) {
    return Response.json(
      { code: "NOT_FOUND", message: "Unknown branding asset." },
      { status: 404 },
    );
  }

  try {
    const asset = await readBrandingAsset(prisma, kindRaw);
    if (!asset) {
      return Response.json(
        { code: "NOT_FOUND", message: "Branding asset not set." },
        { status: 404 },
      );
    }

    const url = new URL(request.url);
    const v = url.searchParams.get("v");
    const etag = `"${asset.objectKey}"`;

    return new Response(new Uint8Array(asset.body), {
      headers: {
        "content-type": asset.contentType,
        "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
        etag,
        ...(v ? { "x-branding-version": v } : {}),
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
