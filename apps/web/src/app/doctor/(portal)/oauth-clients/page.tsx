import { redirect } from "next/navigation";

export default function DoctorOauthClientsRedirect() {
  redirect("/doctor/settings?section=developers&tab=oauth");
}
