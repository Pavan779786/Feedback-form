import { PrismaClient } from "@prisma/client";

// The Prisma schema declares `directUrl = env("DIRECT_URL")` so CLI commands
// (db push / migrate) can use a direct connection while the app uses a pooled
// one. The runtime client never needs the direct URL, but keep a safe fallback
// so a missing DIRECT_URL can never break queries after deployment.
if (!process.env.DIRECT_URL && process.env.DATABASE_URL) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

// Reuse the client across hot reloads in dev and across warm serverless
// invocations in production.
globalForPrisma.prisma = prisma;
