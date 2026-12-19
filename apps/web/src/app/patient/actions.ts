"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

/** Change the signed-in user's display name (any role). */
export async function updateNameAction(
  name: string,
): Promise<{ ok: true; name: string } | { ok: false; error: "invalid" | "failed" }> {
  const clean = (typeof name === "string" ? name : "").replace(/\s+/g, " ").trim();
  if (clean.length < 1 || clean.length > 80) return { ok: false, error: "invalid" };
  try {
    await auth.api.updateUser({ headers: await headers(), body: { name: clean } });
  } catch {
    return { ok: false, error: "failed" };
  }
  revalidatePath("/", "layout");
  return { ok: true, name: clean };
}
