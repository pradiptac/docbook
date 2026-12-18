import { Suspense } from "react";
import type { MessageKey } from "@docbook/i18n";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { Translated } from "./translated";

async function BrandedInner({ id }: { id: MessageKey }) {
  const branding = await loadPlatformBranding();
  const brand = branding.platformName?.trim() || "Docbook";
  return <Translated id={id} params={{ brand }} />;
}

/**
 * Translated string whose `{brand}` placeholder is the configured platform
 * name. Renders an invisible copy while branding loads so layout doesn't jump
 * and the wrong name never flashes.
 */
export function BrandedTranslated({ id }: { id: MessageKey }) {
  return (
    <Suspense
      fallback={
        <span className="invisible">
          <Translated id={id} params={{ brand: "Docbook" }} />
        </span>
      }
    >
      <BrandedInner id={id} />
    </Suspense>
  );
}
