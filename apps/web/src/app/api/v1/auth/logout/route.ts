import { connection } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function POST() {
  await connection();
  await auth.api.signOut({ headers: await headers() });
  return new Response(null, {
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}
