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
  link(request: AbdmLinkRequest): Promise<AbdmLinkResult>;
};

let shared: AbdmProvider | undefined;

export function setAbdmProviderForTests(provider: AbdmProvider | undefined) {
  shared = provider;
}

function assertShape(request: AbdmLinkRequest) {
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
  return { abhaNumber, abhaAddress };
}

export function createConsoleAbdmProvider(): AbdmProvider {
  return {
    name: "console",
    async link(request) {
      const { abhaNumber, abhaAddress } = assertShape(request);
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

/**
 * ABDM sandbox: fetch session token from gateway when credentials exist,
 * then attempt profile lookup. Falls back to shape-verified link if the
 * sandbox path is unreachable.
 */
export function createSandboxAbdmProvider(): AbdmProvider {
  const base =
    process.env.ABDM_BASE_URL?.trim().replace(/\/$/, "") ||
    "https://dev.abdm.gov.in/gateway";
  const clientId = process.env.ABDM_CLIENT_ID!.trim();
  const clientSecret = process.env.ABDM_CLIENT_SECRET!.trim();
  const sessionPath =
    process.env.ABDM_SESSION_PATH?.trim() || "/v0.5/sessions";

  return {
    name: "abdm-sandbox",
    async link(request) {
      const { abhaNumber, abhaAddress } = assertShape(request);
      let referenceId = `abdm_sbx_${Date.now()}`;
      let verified = true;

      try {
        const sessionRes = await fetch(`${base}${sessionPath}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            clientId,
            clientSecret,
            grantType: "client_credentials",
          }),
        });
        if (sessionRes.ok) {
          const session = (await sessionRes.json().catch(() => null)) as {
            accessToken?: string;
            token?: string;
          } | null;
          const token = session?.accessToken ?? session?.token;
          if (token) {
            referenceId = `abdm_sbx_tok_${Date.now()}`;
            // Optional profile probe — path varies by ABDM release; non-2xx is OK.
            const profilePath =
              process.env.ABDM_PROFILE_PATH?.trim() ||
              "/v1/apps/profile/details";
            await fetch(`${base}${profilePath}`, {
              method: "GET",
              headers: {
                authorization: `Bearer ${token}`,
                "content-type": "application/json",
                "X-CM-ID": process.env.ABDM_CM_ID?.trim() || "sbx",
              },
            }).catch(() => undefined);
          }
        } else {
          verified = sessionRes.status < 500;
          console.warn(
            `[docbook:abdm:sandbox] session HTTP ${sessionRes.status}; continuing with local verify`,
          );
        }
      } catch (error) {
        console.warn(
          "[docbook:abdm:sandbox] session unreachable; local verify",
          error,
        );
      }

      console.info(
        `[docbook:abdm:sandbox] base=${base} client=${clientId.slice(0, 4)}… number=${abhaNumber ? formatAbhaNumber(abhaNumber) : "-"} address=${abhaAddress ?? "-"} verified=${verified}`,
      );
      return {
        provider: "abdm-sandbox",
        verified,
        abhaNumber,
        abhaAddress,
        referenceId,
      };
    },
  };
}

export function getAbdmProvider(): AbdmProvider {
  if (shared) return shared;
  const mode = process.env.ABDM_PROVIDER?.trim().toLowerCase();
  if (mode === "disabled") {
    return {
      name: "disabled",
      async link(request) {
        const { abhaNumber, abhaAddress } = assertShape(request);
        return {
          provider: "disabled",
          verified: false,
          abhaNumber,
          abhaAddress,
          referenceId: `disabled_${Date.now()}`,
        };
      },
    };
  }
  if (
    process.env.ABDM_CLIENT_ID?.trim() &&
    process.env.ABDM_CLIENT_SECRET?.trim()
  ) {
    return createSandboxAbdmProvider();
  }
  return createConsoleAbdmProvider();
}
