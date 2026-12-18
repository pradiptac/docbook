import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminSeoRedirect() {
  redirect("/admin/settings?section=templates&tab=seo");
}
