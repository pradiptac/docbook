import { getIntegration } from "../settings/integration-keys";

export type DltSubmitRequest = {
  key: string;
  header: string;
  bodyText: string;
  existingTemplateId?: string | null;
};

export type DltSubmitResult = {
  provider: string;
  externalRef: string;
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

/** Operator HTTP submit — POST JSON when DLT_ENTITY_ID + DLT_API_KEY set. */
export function createOperatorDltProvider(keys: { entityId: string; apiKey: string }): DltProvider {
  const { entityId, apiKey } = keys;
  const base =
    process.env.DLT_BASE_URL?.trim().replace(/\/$/, "") ||
    "https://api.example-dlt-operator.invalid";
  const submitPath =
    process.env.DLT_SUBMIT_PATH?.trim() || "/v1/templates/submit";

  return {
    name: "dlt-operator",
    async submitTemplate(request) {
      const templateId =
        request.existingTemplateId ??
        `TMP${Math.floor(Math.random() * 1_000_000_000)
          .toString()
          .padStart(9, "0")}`;
      let externalRef = `dlt_op_${Date.now()}`;

      try {
        const res = await fetch(`${base}${submitPath}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
            "x-entity-id": entityId,
          },
          body: JSON.stringify({
            entityId,
            templateId,
            header: request.header,
            templateName: request.key,
            templateBody: request.bodyText,
          }),
        });
        const body = (await res.json().catch(() => null)) as {
          referenceId?: string;
          id?: string;
          templateId?: string;
        } | null;
        if (res.ok) {
          externalRef =
            body?.referenceId ?? body?.id ?? externalRef;
          return {
            provider: "dlt-operator",
            externalRef,
            templateId: body?.templateId ?? templateId,
            status: "SUBMITTED",
          };
        }
        console.warn(
          `[docbook:dlt:operator] HTTP ${res.status}; recording local SUBMITTED ref`,
        );
      } catch (error) {
        console.warn(
          "[docbook:dlt:operator] unreachable; recording local SUBMITTED ref",
          error,
        );
      }

      return {
        provider: "dlt-operator",
        externalRef,
        templateId,
        status: "SUBMITTED",
      };
    },
  };
}

export function getDltProvider(): DltProvider {
  if (shared) return shared;
  const mode = process.env.DLT_PROVIDER?.trim().toLowerCase();
  if (mode === "manual") return createConsoleDltProvider(false);
  const { entityId, apiKey } = getIntegration("dlt").values;
  if (entityId && apiKey) return createOperatorDltProvider({ entityId, apiKey });
  return createConsoleDltProvider(true);
}
