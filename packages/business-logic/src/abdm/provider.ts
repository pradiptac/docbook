import {
  formatAbhaNumber,
  normalizeAbhaNumber,
} from "@docbook/validation";

export type AbdmLinkRequest = {
  abhaNumber?: string;
  abhaAddress?: string;
};

export type AbdmLinkResult = {
  provider: string;
  verified: boolean;
  abhaNumber: string | null;
  abhaAddress: string | null;
  referenceId: string;
};

export type AbdmProvider = {
  name: string;
  /**
   * Validate / “link” ABHA identifiers.
   * Console/mock always verifies well-formed ids.
   * Sandbox adapter (future) calls ABDM M1/M2 APIs.
   */
  link(request: AbdmLinkRequest): Promise<AbdmLinkResult>;
};

let shared: AbdmProvider | undefined;

export function setAbdmProviderForTests(provider: AbdmProvider | undefined) {
  shared = provider;
}

export function createConsoleAbdmProvider(): AbdmProvider {
  return {
    name: "console",
    async link(request) {
      const abhaNumber = request.abhaNumber
        ? normalizeAbhaNumber(request.abhaNumber)
        : null;
      const abhaAddress = request.abhaAddress?.trim().toLowerCase() ?? null;
      if (abhaNumber && !/^\d{14}$/.test(abhaNumber)) {
        throw new Error("Invalid ABHA number");
      }
      if (
        abhaAddress &&
        !/^[a-z0-9][a-z0-9_.]+[a-z0-9]@(abdm|sbx)$/.test(abhaAddress)
      ) {
        throw new Error("Invalid ABHA address");
      }
      const referenceId = `console_abha_${Date.now()}`;
      console.info(
        `[docbook:abdm:${referenceId}] link number=${abhaNumber ? formatAbhaNumber(abhaNumber) : "-"} address=${abhaAddress ?? "-"}`,
      );
      return {
        provider: "console",
        verified: true,
        abhaNumber,
        abhaAddress,
        referenceId,
      };
    },
  };
}

/** Default console; set ABDM_PROVIDER=disabled to skip verify (store only). */
export function getAbdmProvider(): AbdmProvider {
  if (shared) return shared;
  const mode = process.env.ABDM_PROVIDER?.trim().toLowerCase();
  if (mode === "disabled") {
    return {
      name: "disabled",
      async link(request) {
        return {
          provider: "disabled",
          verified: false,
          abhaNumber: request.abhaNumber
            ? normalizeAbhaNumber(request.abhaNumber)
            : null,
          abhaAddress: request.abhaAddress?.trim().toLowerCase() ?? null,
          referenceId: `disabled_${Date.now()}`,
        };
      },
    };
  }
  return createConsoleAbdmProvider();
}
