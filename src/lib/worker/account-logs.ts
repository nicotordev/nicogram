import type {
  InstagramAccountLogLevel,
  Prisma,
  PrismaClient,
} from "../../../generated/prisma";

export async function appendAccountLog(
  prisma: PrismaClient,
  instagramAccountId: string,
  event: string,
  message: string,
  options?: {
    level?: InstagramAccountLogLevel;
    metadata?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await prisma.instagramAccountLog.create({
    data: {
      instagramAccountId,
      event,
      message,
      level: options?.level ?? "INFO",
      metadata: options?.metadata,
    },
  });
}
