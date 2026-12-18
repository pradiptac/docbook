import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminCouncilsRedirect() {
  redirect("/admin/settings?section=master-data&catalog=councils");
}
