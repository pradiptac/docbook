import { prisma } from "@docbook/database";
import { provisionNewUser } from "@docbook/business-logic";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { resolveTrustedOrigins } from "@/lib/cors";

/**
 * Better Auth server instance (Phase 2 + Expo Phase 11).
 * Domain roles live in UserRole — never trust client-sent role claims.
 * Partner browser origins: DOCBOOK_CORS_ORIGINS / DOCBOOK_TRUSTED_ORIGINS (D-047).
 */
export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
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
  plugins: [expo(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
