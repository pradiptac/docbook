import { connection } from "next/server";
import { adminCatalogCreate, adminCatalogList } from "@/lib/admin-catalog-api";

export async function GET() {
  await connection();
  return adminCatalogList("indian_state");
}

export async function POST(request: Request) {
  await connection();
  return adminCatalogCreate("indian_state", request);
}
