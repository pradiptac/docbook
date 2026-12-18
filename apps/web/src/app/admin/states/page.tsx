import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminStatesRedirect() {
  redirect("/admin/settings?section=localization&catalog=states");
}
