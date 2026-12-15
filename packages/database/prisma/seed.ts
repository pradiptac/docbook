import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const SPECIALITIES = [
  ["Family Medicine", "family-medicine"],
  ["Cardiology", "cardiology"],
  ["Dermatology", "dermatology"],
  ["Pediatrics", "pediatrics"],
  ["Orthopedics", "orthopedics"],
  ["Gynecology", "gynecology"],
  ["ENT", "ent"],
  ["Psychiatry", "psychiatry"],
  ["General Surgery", "general-surgery"],
  ["Ophthalmology", "ophthalmology"],
] as const;

async function main() {
  for (const [name, slug] of SPECIALITIES) {
    await prisma.speciality.upsert({
      where: { slug },
      create: { name, slug },
      update: { name },
    });
  }
  console.log(`seed: ${SPECIALITIES.length} specialities`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
