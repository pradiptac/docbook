import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminSandboxRedirect() {
  redirect("/admin/settings?section=integrations&tab=sandbox");
}
