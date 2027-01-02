import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Globe, ListChecks, MailQuestion, Smartphone } from "lucide-react";
import { prisma } from "@docbook/database";
import { getInvoiceSeller } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { ErasureLists } from "@/components/privacy/erasure-lists";
import { PolicySection } from "@/components/privacy/policy-section";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Delete your DoctorX account",
  description: "How to delete your DoctorX account and data, on the website or in the app, and what is removed or kept.",
  alternates: { canonical: "/delete-account" },
  openGraph: { title: "Delete your DoctorX account", url: "/delete-account", type: "website" },
};

/** Public page the stores ask for: how to delete an account without having the app. */
export default async function DeleteAccountPage() {
  await connection();
  const owner = await getInvoiceSeller(prisma);
  return (
    <PageShell width="md" chrome="desk">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">Delete your DoctorX account</h1>
        <p className="text-muted-foreground">
          This works for the DoctorX website and app, because both use the same account. Our team checks each request and finishes it within 7
          days.
        </p>
      </div>
      <PolicySection icon={Globe} hue="sky" title="On this website">
        <p>Sign in, open Privacy &amp; data, and choose to delete your account. You do not need the app.</p>
        <Link href="/patient/privacy" className={buttonVariants({ className: "self-start no-underline! text-primary-foreground!" })}>
          Sign in and delete
        </Link>
      </PolicySection>
      <PolicySection icon={Smartphone} hue="mint" title="In the app">
        <p>Open More, then Privacy &amp; data, and choose to delete your account.</p>
      </PolicySection>
      <PolicySection icon={ListChecks} hue="lavender" title="What happens to your data">
        <p>Finish or cancel open visits, lab bookings and plans first. Deleting cannot be undone.</p>
        <ErasureLists />
      </PolicySection>
      <PolicySection icon={MailQuestion} hue="peach" title="Can't sign in, or want only some data deleted?">
        <p>
          Write to us from the <Link href="/support">support page</Link>
          {owner.email ? (
            <>
              {" "}
              or at <a href={`mailto:${owner.email}`}>{owner.email}</a>
            </>
          ) : null}
          . Use the email or mobile number of your account, so we can check that it is yours. To delete only what your phone&apos;s health app
          sent, use the Activity page.
        </p>
      </PolicySection>
      <p className="text-sm text-muted-foreground">
        More about how we use your details: <Link href="/privacy" className="font-medium text-primary underline">privacy policy</Link>.
      </p>
    </PageShell>
  );
}
