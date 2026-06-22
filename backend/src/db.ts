import { PrismaClient } from '@prisma/client';

// Guard against hot-reload (ts-node-dev) exhausting the connection pool.
// In development, reuse the client attached to globalThis across module reloads.
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
