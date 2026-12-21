import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __hardlinePrisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.__hardlinePrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__hardlinePrisma = prisma;
}
