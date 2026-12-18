import { redirect } from "next/navigation";

export default function ClinicOauthClientsRedirect() {
  redirect("/clinic/settings?section=developers&tab=oauth");
}
