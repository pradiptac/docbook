import { redirect } from "next/navigation";

/** Consolidated into Settings hub. */
export default function AdminTemplatesRedirect() {
  redirect("/admin/settings?section=templates&tab=notifications");
}
