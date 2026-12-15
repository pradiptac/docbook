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
 * Default console auto-approves for local/dev.
 * Set DLT_PROVIDER=manual to leave status SUBMITTED until an admin marks approved.
 * Live TRAI/operator APIs are out of scope until credentials exist.
 */
export function getDltProvider(): DltProvider {
  if (shared) return shared;
  const mode = process.env.DLT_PROVIDER?.trim().toLowerCase();
  if (mode === "manual") return createConsoleDltProvider(false);
  return createConsoleDltProvider(true);
}
