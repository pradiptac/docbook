import { toE164IndianMobile } from "@docbook/validation";
import { prisma } from "@docbook/database";
import { provisionNewUser } from "@docbook/business-logic";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { resolveTrustedOrigins } from "@/lib/cors";
import { impersonation } from "@/lib/auth-impersonation";

/**
 * Better Auth server instance (Phase 2 + Expo Phase 11).
 * Domain roles live in UserRole — never trust client-sent role claims.
 * Partner browser origins: DOCBOOK_CORS_ORIGINS / DOCBOOK_TRUSTED_ORIGINS (D-047).
 */
const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  /** Clinic / enterprise SSO entry via Google OIDC when env is set (D-052). */
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : undefined,
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
        input: true,
      },
      /** Set only by OTP sign-in; a typed phone is never treated as proven. */
      phoneVerifiedAt: {
        type: "date",
        required: false,
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      update: {
        // A phone changed from account settings is unproven again.
        before: async (user) =>
          "phone" in user ? { data: { ...user, phoneVerifiedAt: null } } : undefined,
      },
      create: {
        // One number, one account, however it was typed.
        before: async (user) => {
          const typed = (user as { phone?: unknown }).phone;
          const phone = typeof typed === "string" ? toE164IndianMobile(typed) : null;
          return phone ? { data: { ...user, phone } } : undefined;
        },
        after: async (user) => {
          await provisionNewUser(prisma, {
            id: user.id,
            email: user.email,
            name: user.name,
          });
        },
      },
    },
  },
  trustedOrigins: resolveTrustedOrigins(),
  plugins: [expo(), impersonation(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
