import { useState } from "react";
import { View } from "react-native";
import type { CertificateView } from "@docbook/api-client";
import { SureButton } from "@/components/phone-list";
import { Button, ErrorText, type PillTone } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { useErrorHandler } from "@/lib/use-load";

/** How each second-opinion state is shown to the doctor. */
export const OPINION_STATUS: Record<string, { label: string; tone: PillTone }> = {
  OPEN: { label: "Waiting for reply", tone: "amber" },
  ANSWERED: { label: "Answered", tone: "mint" },
  DECLINED: { label: "Declined", tone: "grey" },
  EXPIRED: { label: "No reply", tone: "grey" },
  CANCELLED: { label: "Withdrawn", tone: "grey" },
};

const day = (ymd: string) => formatCalendarDate(ymd, { weekday: false });

/** "Rest 02/01/2027 to 04/01/2027 (3 days)" or "Fit from 05/01/2027". */
export function certificatePeriod(c: CertificateView) {
  if (c.restFrom && c.restTo)
    return `Rest ${day(c.restFrom)} to ${day(c.restTo)}${c.days ? ` (${c.days} day${c.days === 1 ? "" : "s"})` : ""}`;
  return c.fitFrom ? `Fit from ${day(c.fitFrom)}` : "";
}

/** Open the PDF, or withdraw the certificate after asking once more. */
export function CertificateActions({ c, onChanged }: { c: CertificateView; onChanged: () => void }) {
  const fail = useErrorHandler();
  const [busy, setBusy] = useState<"pdf" | "withdraw" | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function run(key: "pdf" | "withdraw", fn: () => Promise<unknown>, problem: string) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(fail(e, problem));
    }
    setBusy(null);
  }
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button
          compact
          variant="ghost"
          label="Open PDF"
          loading={busy === "pdf"}
          disabled={busy !== null}
          onPress={() =>
            void run(
              "pdf",
              async () => {
                // Loaded here: the file parts of the app exist on phones only.
                const { openSignedFile } = await import("@/lib/files");
                await openSignedFile(api.certificatePdfUrl(c.id), `${c.certNumber}.pdf`, "application/pdf");
              },
              "Could not open the PDF.",
            )
          }
        />
        {c.revokedAt ? null : (
          <SureButton
            label="Withdraw"
            question="Withdraw this certificate? Anyone who scans its QR code will see it is no longer valid."
            yes="Yes, withdraw"
            loading={busy === "withdraw"}
            disabled={busy !== null}
            onYes={() =>
              void run(
                "withdraw",
                async () => {
                  await api.withdrawCertificate(c.id);
                  onChanged();
                },
                "Could not withdraw it.",
              )
            }
          />
        )}
      </View>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
