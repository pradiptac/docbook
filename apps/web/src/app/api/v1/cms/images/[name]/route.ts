import { connection } from "next/server";
import { readCmsImage } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Ctx = { params: Promise<{ name: string }> };

/** Public CMS images. Names are unique per upload, so they cache forever. */
export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const { name } = await ctx.params;
  try {
    const image = await readCmsImage(decodeURIComponent(name));
    if (!image) {
      return Response.json(
        { code: "NOT_FOUND", message: "Image not found." },
        { status: 404 },
      );
    }
    return new Response(new Uint8Array(image.body), {
      headers: {
        "content-type": image.contentType,
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
