import { prisma } from "@/lib/prisma";
import { cache } from "react";

export type WorkspaceAccount = {
  id: string;
  username: string;
  imageURL: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** Dedupe lookups inside one React render pass (layout + page). */
export const getWorkspaceAccount = cache(
  async (workspaceId: string): Promise<WorkspaceAccount | null> => {
    return prisma.instagramAccount.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        username: true,
        imageURL: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
);
