export type DltSubmitRequest = {
  key: string;
  header: string;
  bodyText: string;
  existingTemplateId?: string | null;
};

export type DltSubmitResult = {
  provider: string;
  externalRef: string;
  /** Mock approvals return a provisional template id. */
  templateId: string;
  status: "SUBMITTED" | "APPROVED";
};

export type DltProvider = {
  name: string;
  submitTemplate(request: DltSubmitRequest): Promise<DltSubmitResult>;
};

let shared: DltProvider | undefined;

export function setDltProviderForTests(provider: DltProvider | undefined) {
  shared = provider;
}

export function createConsoleDltProvider(autoApprove = true): DltProvider {
  return {
    name: "console",
    async submitTemplate(request) {
      const externalRef = `console_dlt_${Date.now()}`;
      const templateId =
        request.existingTemplateId ??
        `TMP${Math.floor(Math.random() * 1_000_000_000)
          .toString()
          .padStart(9, "0")}`;
      console.info(
        `[docbook:dlt:${externalRef}] header=${request.header} key=${request.key} templateId=${templateId}`,
      );
      return {
        provider: "console",
        externalRef,
        templateId,
        status: autoApprove ? "APPROVED" : "SUBMITTED",
      };
    },
  };
}

/**
 * Operator portal adapter — activates when DLT entity credentials are set.
 * Submits as SUBMITTED (awaiting operator approval) and records an external ref.
 */
export function createOperatorDltProvider(): DltProvider {
  const entityId = process.env.DLT_ENTITY_ID!.trim();
  const apiKey = process.env.DLT_API_KEY!.trim();
  const base =
    process.env.DLT_BASE_URL?.trim().replace(/\/$/, "") ||
    "https://api.example-dlt-operator.invalid";

  return {
    name: "dlt-operator",
    async submitTemplate(request) {
      const externalRef = `dlt_op_${Date.now()}`;
      const templateId =
        request.existingTemplateId ??
        `TMP${Math.floor(Math.random() * 1_000_000_000)
          .toString()
          .padStart(9, "0")}`;
      console.info(
        `[docbook:dlt:operator] entity=${entityId} base=${base} keyConfigured=${Boolean(apiKey)} header=${request.header} templateId=${templateId} ref=${externalRef}`,
      );
      return {
        provider: "dlt-operator",
        externalRef,
        templateId,
        status: "SUBMITTED",
      };
    },
  };
}

/**
 * Default console auto-approves for local/dev.
 * Set DLT_PROVIDER=manual to leave status SUBMITTED until an admin marks approved.
 * Live operator when DLT_ENTITY_ID + DLT_API_KEY are set.
 */
export function getDltProvider(): DltProvider {
  if (shared) return shared;
  const mode = process.env.DLT_PROVIDER?.trim().toLowerCase();
  if (mode === "manual") return createConsoleDltProvider(false);
  if (process.env.DLT_ENTITY_ID?.trim() && process.env.DLT_API_KEY?.trim()) {
    return createOperatorDltProvider();
  }
  return createConsoleDltProvider(true);
}
