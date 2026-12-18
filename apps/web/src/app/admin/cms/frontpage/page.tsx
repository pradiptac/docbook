import { redirect } from "next/navigation";

/** Deep link into Settings → Landing Pages → Frontpage CMS. */
export default function AdminFrontpageCmsRedirect() {
  redirect("/admin/settings?section=landing&tab=frontpage");
}
