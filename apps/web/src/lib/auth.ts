import { prisma } from "@docbook/database";
import { provisionNewUser } from "@docbook/business-logic";
import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

/**
 * Better Auth server instance (Phase 2 + Expo Phase 11).
 * Domain roles live in UserRole — never trust client-sent role claims.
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
  trustedOrigins: [
    process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    "http://127.0.0.1:3000",
    "docbook://",
    "exp://",
    "http://localhost:8081",
    "http://127.0.0.1:8081",
  ],
  plugins: [expo(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
