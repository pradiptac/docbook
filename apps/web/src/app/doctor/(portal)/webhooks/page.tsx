import { redirect } from "next/navigation";

export default function DoctorWebhooksRedirect() {
  redirect("/doctor/settings?section=developers&tab=webhooks");
}
