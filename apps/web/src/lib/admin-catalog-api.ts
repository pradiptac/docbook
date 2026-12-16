import { prisma } from "@docbook/database";
import {
  createCatalogItem,
  deleteCatalogItem,
  listCatalog,
  updateCatalogItem,
  type CatalogKind,
} from "@docbook/business-logic";
import { adminCatalogCreateSchema, adminCatalogUpdateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function adminCatalogList(kind: CatalogKind) {
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const items = await listCatalog(prisma, kind);
    return Response.json(
      { items },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function adminCatalogCreate(kind: CatalogKind, request: Request) {
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminCatalogCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid catalogue payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const item = await createCatalogItem(prisma, kind, parsed.data, authz.userId);
    return Response.json(
      { item },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function adminCatalogPatch(
  kind: CatalogKind,
  id: string,
  request: Request,
) {
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminCatalogUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid catalogue payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const item = await updateCatalogItem(
      prisma,
      kind,
      id,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { item },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function adminCatalogDelete(kind: CatalogKind, id: string) {
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    await deleteCatalogItem(prisma, kind, id, authz.userId);
    return new Response(null, {
      status: 204,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
