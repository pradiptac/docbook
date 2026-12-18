import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminPlansRedirect() {
  redirect("/admin/settings?section=plans");
}
