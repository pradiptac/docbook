import { connection } from "next/server";
import { adminCatalogDelete, adminCatalogPatch } from "@/lib/admin-catalog-api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const { id } = await ctx.params;
  return adminCatalogPatch("speciality", id, request);
}

export async function DELETE(_request: Request, ctx: Ctx) {
  await connection();
  const { id } = await ctx.params;
  return adminCatalogDelete("speciality", id);
}
