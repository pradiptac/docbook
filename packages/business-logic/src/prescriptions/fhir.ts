import { createHash } from "node:crypto";
import type { RxSnapshot } from "./esign";

/** Stable UUID (v5 layout) for a resource reference, so a re-export keeps its ids. */
function uuidFor(ref: string) {
  const h = createHash("sha1").update(`docbook:${ref}`).digest("hex");
  const variant = (
    (Number.parseInt(h.slice(16, 18), 16) & 0x3f) |
    0x80
  ).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(18, 20)}-${h.slice(20, 32)}`;
}

/**
 * A signed prescription as a FHIR R4 document Bundle following the NRCeS
 * "PrescriptionRecord" profile that ABDM uses for health records: a
 * Composition, the Patient and Practitioner, one MedicationRequest per line,
 * the diagnosis as a Condition, and the signed PDF as a Binary.
 *
 * Medicines are sent as text (no SNOMED or drug-database codes yet), which
 * ABDM accepts for prescriptions written from a local medicine list.
 */
export type FhirBundle = {
  resourceType: "Bundle";
  id: string;
  meta: { versionId: string; lastUpdated: string; profile: string[] };
  identifier: { system: string; value: string };
  type: "document";
  timestamp: string;
  entry: { fullUrl: string; resource: Record<string, unknown> }[];
};

const PROFILE = "https://nrces.in/ndhm/fhir/r4/StructureDefinition";
const SNOMED = "http://snomed.info/sct";

export function prescriptionFhirBundle(
  snapshot: RxSnapshot,
  opts: {
    prescriptionId: string;
    patientId: string;
    abhaAddress?: string | null;
    pdfBase64?: string | null;
    baseUrl: string;
  },
): FhirBundle {
  const ts = snapshot.signedAt ?? new Date().toISOString();
  const ids = {
    composition: `Composition/${opts.prescriptionId}-v${snapshot.version}`,
    patient: `Patient/${opts.patientId}`,
    practitioner: `Practitioner/${opts.prescriptionId}-doctor`,
    condition: `Condition/${opts.prescriptionId}-dx`,
    binary: `Binary/${opts.prescriptionId}-v${snapshot.version}-pdf`,
  };
  const url = (ref: string) => `urn:uuid:${uuidFor(ref)}`;
  const meds = snapshot.items.map((item, i) => {
    const ref = `MedicationRequest/${opts.prescriptionId}-${i + 1}`;
    const num = /\d+(\.\d+)?/.exec(item.strength ?? "")?.[0];
    const named = num && new RegExp(`\\b${num}\\b`).test(item.medicineName);
    const name = [item.medicineName, named ? null : item.strength]
      .filter(Boolean)
      .join(" ");
    const how = [
      item.frequency,
      item.timing,
      item.duration && `for ${item.duration}`,
      item.instructions,
    ]
      .filter(Boolean)
      .join(", ");
    return {
      ref,
      resource: {
        resourceType: "MedicationRequest",
        id: ref.split("/")[1],
        meta: { profile: [`${PROFILE}/MedicationRequest`] },
        status: "active",
        intent: "order",
        medicationCodeableConcept: {
          text:
            item.genericName && item.genericName !== item.medicineName
              ? `${name} (${item.genericName})`
              : name,
        },
        subject: {
          reference: url(ids.patient),
          display: snapshot.patient.name,
        },
        authoredOn: ts,
        requester: {
          reference: url(ids.practitioner),
          display: snapshot.doctor.name,
        },
        ...(snapshot.diagnosis
          ? { reasonReference: [{ reference: url(ids.condition) }] }
          : {}),
        dosageInstruction: [
          {
            text: how || undefined,
            ...(item.route ? { route: { text: item.route } } : {}),
          },
        ],
        ...(item.quantity
          ? {
              dispenseRequest: {
                quantity: {
                  value: Number.parseFloat(item.quantity) || undefined,
                  unit: item.quantity.replace(/^[\d.]+\s*/, "") || undefined,
                },
              },
            }
          : {}),
      },
    };
  });

  const entries: FhirBundle["entry"] = [
    {
      fullUrl: url(ids.composition),
      resource: {
        resourceType: "Composition",
        id: ids.composition.split("/")[1],
        meta: { profile: [`${PROFILE}/PrescriptionRecord`] },
        language: "en-IN",
        identifier: {
          system: `${opts.baseUrl}/rx`,
          value: snapshot.rxNumber ?? opts.prescriptionId,
        },
        status: "final",
        type: {
          coding: [
            {
              system: SNOMED,
              code: "440545006",
              display: "Prescription record",
            },
          ],
          text: "Prescription record",
        },
        subject: {
          reference: url(ids.patient),
          display: snapshot.patient.name,
        },
        date: ts,
        author: [
          { reference: url(ids.practitioner), display: snapshot.doctor.name },
        ],
        title: "Prescription record",
        section: [
          {
            title: "Prescription record",
            code: {
              coding: [
                {
                  system: SNOMED,
                  code: "440545006",
                  display: "Prescription record",
                },
              ],
            },
            entry: [
              ...meds.map((m) => ({
                reference: url(m.ref),
                type: "MedicationRequest",
              })),
              ...(opts.pdfBase64
                ? [{ reference: url(ids.binary), type: "Binary" }]
                : []),
            ],
          },
        ],
      },
    },
    {
      fullUrl: url(ids.patient),
      resource: {
        resourceType: "Patient",
        id: opts.patientId,
        meta: { profile: [`${PROFILE}/Patient`] },
        ...(opts.abhaAddress
          ? {
              identifier: [
                {
                  system: "https://healthid.abdm.gov.in",
                  value: opts.abhaAddress,
                },
              ],
            }
          : {}),
        name: [{ text: snapshot.patient.name }],
      },
    },
    {
      fullUrl: url(ids.practitioner),
      resource: {
        resourceType: "Practitioner",
        id: ids.practitioner.split("/")[1],
        meta: { profile: [`${PROFILE}/Practitioner`] },
        ...(snapshot.doctor.registration
          ? {
              identifier: [
                {
                  type: {
                    coding: [
                      {
                        system: "http://terminology.hl7.org/CodeSystem/v2-0203",
                        code: "MD",
                        display: "Medical License number",
                      },
                    ],
                  },
                  value: snapshot.doctor.registration,
                },
              ],
            }
          : {}),
        name: [{ text: snapshot.doctor.name }],
        ...(snapshot.doctor.qualifications
          ? {
              qualification: [
                { code: { text: snapshot.doctor.qualifications } },
              ],
            }
          : {}),
      },
    },
    ...meds.map((m) => ({ fullUrl: url(m.ref), resource: m.resource })),
  ];
  if (snapshot.diagnosis) {
    entries.push({
      fullUrl: url(ids.condition),
      resource: {
        resourceType: "Condition",
        id: ids.condition.split("/")[1],
        meta: { profile: [`${PROFILE}/Condition`] },
        code: { text: snapshot.diagnosis },
        subject: { reference: url(ids.patient) },
      },
    });
  }
  if (opts.pdfBase64) {
    entries.push({
      fullUrl: url(ids.binary),
      resource: {
        resourceType: "Binary",
        id: ids.binary.split("/")[1],
        meta: { profile: [`${PROFILE}/Binary`] },
        contentType: "application/pdf",
        data: opts.pdfBase64,
      },
    });
  }
  return {
    resourceType: "Bundle",
    id: `${opts.prescriptionId}-v${snapshot.version}`,
    meta: {
      versionId: String(snapshot.version),
      lastUpdated: ts,
      profile: [`${PROFILE}/DocumentBundle`],
    },
    identifier: {
      system: `${opts.baseUrl}/rx`,
      value: snapshot.verifyCode ?? opts.prescriptionId,
    },
    type: "document",
    timestamp: ts,
    entry: entries,
  };
}
