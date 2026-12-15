import { connection } from "next/server";
import { adminCatalogCreate, adminCatalogList } from "@/lib/admin-catalog-api";

export async function GET() {
  await connection();
  return adminCatalogList("registration_council");
}

export async function POST(request: Request) {
  await connection();
  return adminCatalogCreate("registration_council", request);
}
