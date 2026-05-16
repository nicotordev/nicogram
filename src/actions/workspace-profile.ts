"use server";

import { fetchInstagramProfileViaBrowser } from "@/lib/automation/instagram-profile-sync";
import {
  formatSyncCooldownMessage,
  syncCooldownRemainingMs,
} from "@/lib/instagram-sync-cooldown";
import { prisma } from "@/lib/prisma";
import { buildProxy } from "@/lib/worker/account-session";
import { revalidatePath } from "next/cache";

export type SyncWorkspaceProfileResult =
  | { ok: true; mediaSynced: number }
  | { ok: false; error: string };

export async function syncWorkspaceProfileAction(
  workspaceId: string,
): Promise<SyncWorkspaceProfileResult> {
  const id = workspaceId.trim();
  if (!id) {
    return { ok: false, error: "Workspace inválido." };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id },
    select: {
      username: true,
      instagramPk: true,
      status: true,
      lastSyncedAt: true,
      proxy: true,
    },
  });

  if (!account) {
    return { ok: false, error: "La cuenta no existe." };
  }
  if (account.status !== "ACTIVE") {
    return {
      ok: false,
      error: "La cuenta debe estar activa para sincronizar el perfil.",
    };
  }

  const cooldownMs = syncCooldownRemainingMs(account.lastSyncedAt);
  if (cooldownMs > 0) {
    return { ok: false, error: formatSyncCooldownMessage(cooldownMs) };
  }

  let profile;
  try {
    const synced = await fetchInstagramProfileViaBrowser({
      accountId: id,
      username: account.username,
      proxy: account.proxy ? buildProxy(account.proxy) : undefined,
    });
    profile = synced;
    if (
      (!profile.instagramPk || profile.instagramPk === "0") &&
      account.instagramPk
    ) {
      profile.instagramPk = account.instagramPk;
    }
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Error al sincronizar con el navegador.";
    return { ok: false, error: message };
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.instagramAccount.update({
      where: { id },
      data: {
        ...(/^\d+$/.test(profile.instagramPk)
          ? { instagramPk: profile.instagramPk }
          : account.instagramPk
            ? { instagramPk: account.instagramPk }
            : {}),
        displayName: profile.displayName,
        biography: profile.biography,
        imageURL: profile.imageURL,
        followersCount: profile.followersCount,
        followingCount: profile.followingCount,
        mediaCount: profile.mediaCount,
        isPrivate: profile.isPrivate,
        isVerified: profile.isVerified,
        lastSyncedAt: now,
      },
    });

    const syncedShortcodes = [
      ...new Set(
        profile.media
          .map((m) => m.shortcode?.trim())
          .filter((s): s is string => Boolean(s)),
      ),
    ];

    const mediaData = (item: (typeof profile.media)[number]) => ({
      shortcode: item.shortcode,
      caption: item.caption,
      mediaType: item.mediaType,
      thumbnailUrl: item.thumbnailUrl,
      permalink: item.permalink,
      ...(item.likeCount != null ? { likeCount: item.likeCount } : {}),
      ...(item.commentCount != null ? { commentCount: item.commentCount } : {}),
      takenAt: item.takenAt,
      isPinned: item.isPinned,
      isArchived: false as const,
    });

    for (const item of profile.media) {
      const existing = item.shortcode
        ? await tx.instagramMedia.findFirst({
            where: { instagramAccountId: id, shortcode: item.shortcode },
            select: { id: true },
          })
        : null;

      if (existing) {
        await tx.instagramMedia.update({
          where: { id: existing.id },
          data: {
            ...mediaData(item),
            instagramMediaPk: item.instagramMediaPk,
          },
        });
        continue;
      }

      await tx.instagramMedia.upsert({
        where: {
          instagramAccountId_instagramMediaPk: {
            instagramAccountId: id,
            instagramMediaPk: item.instagramMediaPk,
          },
        },
        create: {
          instagramAccountId: id,
          ...item,
        },
        update: mediaData(item),
      });
    }

    if (
      syncedShortcodes.length >= 3 &&
      syncedShortcodes.length >=
        Math.floor((profile.mediaCount || syncedShortcodes.length) * 0.6)
    ) {
      await tx.instagramMedia.deleteMany({
        where: {
          instagramAccountId: id,
          shortcode: { notIn: syncedShortcodes },
        },
      });
    }

    await tx.instagramAccountLog.create({
      data: {
        instagramAccountId: id,
        event: "profile_synced",
        message: `Perfil sincronizado vía navegador (${profile.media.length} publicaciones).`,
        level: "INFO",
      },
    });
  });

  revalidatePath(`/workspace/${id}`);
  return { ok: true, mediaSynced: profile.media.length };
}

export type ArchiveWorkspaceMediaResult =
  | { ok: true }
  | { ok: false; error: string };

export async function archiveWorkspaceMediaAction(
  workspaceId: string,
  mediaId: string,
): Promise<ArchiveWorkspaceMediaResult> {
  const accountId = workspaceId.trim();
  const id = mediaId.trim();
  if (!accountId || !id) {
    return { ok: false, error: "Datos inválidos." };
  }

  const updated = await prisma.instagramMedia.updateMany({
    where: { id, instagramAccountId: accountId },
    data: { isArchived: true },
  });

  if (updated.count === 0) {
    return { ok: false, error: "Publicación no encontrada." };
  }

  revalidatePath(`/workspace/${accountId}`);
  return { ok: true };
}

export async function restoreWorkspaceMediaAction(
  workspaceId: string,
  mediaId: string,
): Promise<ArchiveWorkspaceMediaResult> {
  const accountId = workspaceId.trim();
  const id = mediaId.trim();
  if (!accountId || !id) {
    return { ok: false, error: "Datos inválidos." };
  }

  const updated = await prisma.instagramMedia.updateMany({
    where: { id, instagramAccountId: accountId },
    data: { isArchived: false },
  });

  if (updated.count === 0) {
    return { ok: false, error: "Publicación no encontrada." };
  }

  revalidatePath(`/workspace/${accountId}`);
  return { ok: true };
}
