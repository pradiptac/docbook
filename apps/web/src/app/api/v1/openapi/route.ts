import { connection } from "next/server";
import { buildOpenApiDocument } from "@docbook/validation";

export async function GET(request: Request) {
  await connection();
  const origin = new URL(request.url).origin;
  const document = buildOpenApiDocument({ serverUrl: origin });
  return Response.json(document, {
    headers: {
      "cache-control": "public, max-age=60",
      "content-type": "application/json; charset=utf-8",
    },
  });
}
