import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminDltRedirect() {
  redirect("/admin/settings?section=sms&tab=dlt-templates");
}
