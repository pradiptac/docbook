import { redirect } from "next/navigation";

/** Legacy path — homepage CMS lives under CMS Pages → Home. */
export default function AdminCmsFrontpageRedirect() {
  redirect("/admin/cms?category=home&tab=content");
}
