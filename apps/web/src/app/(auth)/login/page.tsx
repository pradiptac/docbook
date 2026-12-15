import Link from "next/link";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Docbook
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted-foreground">
          Access your patient account. Doctors and clinics use the same login.
        </p>
      </div>
      <LoginForm />
      <p className="text-sm text-muted-foreground">
        No account yet?{" "}
        <Link href="/register" className="underline underline-offset-4">
          Create one
        </Link>
      </p>
    </main>
  );
}
