import { prisma } from "@/lib/prisma";
import { cache } from "react";

export type WorkspaceMediaItem = {
  id: string;
  instagramMediaPk: string;
  shortcode: string | null;
  caption: string | null;
  mediaType: string;
  thumbnailUrl: string | null;
  permalink: string | null;
  likeCount: number | null;
  commentCount: number | null;
  takenAt: Date | null;
  isPinned: boolean;
};

export type WorkspaceProfile = {
  id: string;
  username: string;
  displayName: string | null;
  imageURL: string | null;
  biography: string | null;
  followersCount: number | null;
  followingCount: number | null;
  mediaCount: number | null;
  isPrivate: boolean;
  isVerified: boolean;
  status: string;
  lastSyncedAt: Date | null;
  hasSession: boolean;
  media: WorkspaceMediaItem[];
};

export const getWorkspaceProfile = cache(
  async (workspaceId: string): Promise<WorkspaceProfile | null> => {
    const account = await prisma.instagramAccount.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        username: true,
        displayName: true,
        imageURL: true,
        biography: true,
        followersCount: true,
        followingCount: true,
        mediaCount: true,
        isPrivate: true,
        isVerified: true,
        status: true,
        lastSyncedAt: true,
        session: { select: { id: true } },
        media: {
          where: { isArchived: false },
          orderBy: [
            { isPinned: "desc" },
            { takenAt: "desc" },
            { createdAt: "desc" },
          ],
          take: 60,
          select: {
            id: true,
            instagramMediaPk: true,
            shortcode: true,
            caption: true,
            mediaType: true,
            thumbnailUrl: true,
            permalink: true,
            likeCount: true,
            commentCount: true,
            takenAt: true,
            isPinned: true,
          },
        },
      },
    });

    if (!account) return null;

    return {
      ...account,
      hasSession: Boolean(account.session),
      media: account.media,
    };
  },
);
