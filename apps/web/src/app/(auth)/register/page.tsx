import Link from "next/link";
import { RegisterForm } from "./register-form";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Docbook
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Create patient account
        </h1>
        <p className="text-muted-foreground">
          You start as a patient. Doctor and clinic roles are added in later
          onboarding flows.
        </p>
      </div>
      <RegisterForm />
      <p className="text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </main>
  );
}
