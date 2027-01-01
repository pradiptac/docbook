import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Translated } from "@/components/i18n/translated";
import { AuthShell } from "../auth-shell";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password", robots: { index: false, follow: true } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title={<Translated id="auth.resetTitle" />}
      support={<Translated id="auth.resetSupport" />}
      footer={
        <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">
          <Translated id="nav.signIn" />
        </Link>
      }
    >
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
