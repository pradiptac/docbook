import { connection } from "next/server";
import { adminCatalogCreate, adminCatalogList } from "@/lib/admin-catalog-api";

export async function GET() {
  await connection();
  return adminCatalogList("spoken_language");
}

export async function POST(request: Request) {
  await connection();
  return adminCatalogCreate("spoken_language", request);
}
