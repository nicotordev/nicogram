import { prisma } from "@/lib/prisma";
import { cache } from "react";
import type { InstagramAccountStatus } from "../../generated/prisma";

export type WorkspaceAccount = {
  id: string;
  username: string;
  displayName: string | null;
  imageURL: string | null;
  status: InstagramAccountStatus;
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
        displayName: true,
        imageURL: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
);
