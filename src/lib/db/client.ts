import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export type Tx = PrismaClient | Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

/** Runs `fn` inside a transaction, reusing the caller's transaction when one is already active. */
export function txScope(db: Tx) {
  return {
    run: <T>(fn: (db: Tx) => Promise<T>) => (db instanceof PrismaClient ? db.$transaction((t) => fn(t), { maxWait: 10_000, timeout: 30_000 }) : fn(db)),
  };
}
