import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return (
    <PageShell width="sm" chrome="auth">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Patient account
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Create your Docbook profile
        </h1>
        <p className="text-muted-foreground">
          Always free for patients. Search and book after you create your
          account, or browse first and sign in only when you book.
        </p>
      </div>
      <div className="uv-fade-up-delay uv-panel p-6 sm:p-8">
        <RegisterForm />
      </div>
      <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </PageShell>
  );
}
