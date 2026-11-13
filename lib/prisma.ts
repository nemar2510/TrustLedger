import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

// Read the PostgreSQL connection string.
const connectionString = process.env.DATABASE_URL;

// Ensure the database URL exists.
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

// Create the PostgreSQL adapter.
const adapter = new PrismaPg({ connectionString });

// Prevent multiple Prisma Client instances during development.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Reuse an existing Prisma Client or create a new one.
export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ adapter });

// Store the instance globally during development.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}