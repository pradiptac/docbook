import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminQualificationsRedirect() {
  redirect("/admin/settings?section=master-data&catalog=qualifications");
}
