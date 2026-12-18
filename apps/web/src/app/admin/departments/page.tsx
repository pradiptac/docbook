import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminDepartmentsRedirect() {
  redirect("/admin/settings?section=master-data&catalog=departments");
}
