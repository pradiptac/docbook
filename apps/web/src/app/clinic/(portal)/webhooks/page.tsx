import { redirect } from "next/navigation";

export default function ClinicWebhooksRedirect() {
  redirect("/clinic/settings?section=developers&tab=webhooks");
}
