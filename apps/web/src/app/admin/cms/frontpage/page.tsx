import { redirect } from "next/navigation";

/** Reserved deep link until Frontpage CMS is built. */
export default function AdminFrontpageCmsRedirect() {
  redirect("/admin/settings?section=templates&tab=frontpage");
}
