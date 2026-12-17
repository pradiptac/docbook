import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
loadEnv({ path: resolve(root, ".env") });
loadEnv({ path: resolve(root, "apps/web/.env.local"), override: false });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // `env("DATABASE_URL")` throws while this file is loaded, and every Prisma
    // command loads it. `prisma generate` does not connect, so image builds and
    // typecheck must succeed when the variable is absent. Migrate and other
    // commands that connect still fail with an empty URL until it is set.
    url: process.env.DATABASE_URL ?? "",
  },
});
