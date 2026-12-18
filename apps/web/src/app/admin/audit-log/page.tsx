import { redirect } from "next/navigation";

/** Legacy path from older nav / docs — keep a permanent redirect. */
export default function AdminAuditLogRedirect() {
  redirect("/admin/audit");
}
