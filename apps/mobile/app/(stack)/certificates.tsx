import type { DoctorCertificateView } from "@docbook/api-client";
import { router } from "expo-router";
import { CertificateActions, certificatePeriod } from "@/components/certificates";
import { PhoneList } from "@/components/phone-list";
import { LinkButton, Muted, Pill, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";

/** Every certificate the doctor has issued: open the PDF, or withdraw it. New ones start from a visit. */
export default function CertificatesScreen() {
  const data = useLoad<DoctorCertificateView[]>(() => api.listMyCertificates(), [], { fallback: "Could not load certificates." });
  return (
    <ScrollScreen>
      <Muted>To write a new one, open the patient and choose “Certificate” on the visit.</Muted>
      <LinkButton label="Open my patients" onPress={() => router.push("/doctor-patients")} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {data.data ? (
          <PhoneList
            id="certificates"
            titleLabel="Patient"
            rows={data.data.map((c) => ({
              id: c.id,
              title: c.patient,
              icon: c.kind === "FITNESS" ? "fitness-outline" : "bed-outline",
              hue: c.kind === "FITNESS" ? "mint" : "sky",
              cells: {
                type: c.title,
                period: certificatePeriod(c),
                issued: formatIstDate(c.createdAt),
                visit: formatIstDate(c.visitAt),
                number: c.certNumber,
                reason: c.diagnosis,
                status: c.revokedAt ? "Withdrawn" : "Valid",
              },
              tags: c.revokedAt ? <Pill label="Withdrawn" tone="grey" /> : <Pill label="Valid" tone="mint" />,
              actions: <CertificateActions c={c} onChanged={() => void data.reload({ silent: true })} />,
            }))}
            columns={[
              { id: "type", label: "Type" },
              { id: "period", label: "Dates" },
              { id: "issued", label: "Issued" },
              { id: "number", label: "Number" },
              { id: "visit", label: "Visit", off: true },
              { id: "reason", label: "Reason", off: true },
              { id: "status", label: "Status", off: true },
            ]}
            searchPlaceholder="Search by patient or number"
            emptyText="Certificates you issue appear here."
          />
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
