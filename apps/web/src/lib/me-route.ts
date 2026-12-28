import { connection } from "next/server";
import { AuthorizationError } from "@docbook/business-logic";
import type { UserRole } from "@docbook/shared-types";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Signed-in (session) route body: runs `fn` with the user id and returns JSON. */
export async function meRoute<T>(
  fn: (userId: string, roles: UserRole[], impersonated: boolean) => Promise<T>,
  options: { roles?: UserRole[]; status?: number } = {},
): Promise<Response> {
  await connection();
  const authz = await requireSessionUser(options.roles);
  if (authz instanceof Response) return authz;
  try {
    const data = await fn(authz.userId, authz.roles, Boolean(authz.impersonated));
    // A file download.
    if (data instanceof Response) return data;
    return Response.json(data ?? { ok: true }, { status: options.status ?? 200, headers: noStore });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400, headers: noStore });
    }
    return jsonError(error);
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = (await request.json()) as unknown;
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

/** Reads a multipart upload: the `file` field as a Buffer plus the text fields. */
export async function readUpload(request: Request): Promise<{
  body: Buffer;
  fileName: string;
  field: (key: string) => string | null;
}> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new AuthorizationError("VALIDATION_ERROR", "Upload a file.", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new AuthorizationError("VALIDATION_ERROR", "Choose a file to upload.", 400);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new AuthorizationError("FILE_TOO_LARGE", "Files can be up to 10 MB.", 413);
  }
  return {
    body: Buffer.from(await file.arrayBuffer()),
    fileName: file.name,
    field: (key) => {
      const v = form.get(key);
      return typeof v === "string" && v.trim() ? v.trim() : null;
    },
  };
}
