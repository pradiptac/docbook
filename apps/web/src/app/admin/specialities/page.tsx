import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminSpecialitiesRedirect() {
  redirect("/admin/settings?section=master-data&catalog=specialities");
}
