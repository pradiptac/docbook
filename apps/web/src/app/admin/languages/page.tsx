import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminLanguagesRedirect() {
  redirect("/admin/settings?section=localization&catalog=languages");
}
