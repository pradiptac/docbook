import { Suspense } from "react";
import { TestGuideFormPage } from "../form-page";

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  return <TestGuideFormPage slug={(await params).slug} />;
}

export default function EditTestGuidePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
