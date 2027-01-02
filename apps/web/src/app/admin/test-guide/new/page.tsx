import { Suspense } from "react";
import { TestGuideFormPage } from "../form-page";

export default function NewTestGuidePage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <TestGuideFormPage slug={null} />
    </Suspense>
  );
}
