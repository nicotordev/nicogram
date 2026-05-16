"use server";

import { fetchInstagramRelationsViaBrowser } from "@/lib/automation/instagram-relations-sync";
import type { InstagramRelationUser } from "@/lib/instagram-relations";
import {
  formatRelationsSyncCooldownMessage,
  relationsSyncCooldownRemainingMs,
} from "@/lib/instagram-relations-sync-cooldown";
import { prisma } from "@/lib/prisma";
import { buildProxy } from "@/lib/worker/account-session";
import { revalidatePath } from "next/cache";
import type { InstagramRelationKind } from "../../generated/prisma";

export type SyncWorkspaceRelationsResult =
  | { ok: true; followers: number; following: number }
  | { ok: false; error: string };

/** SQLite limita ~999 variables por query; ~8 campos por fila → lotes pequeños. */
const PERSIST_BATCH_SIZE = 80;

async function persistRelationList(
  accountId: string,
  kind: InstagramRelationKind,
  users: InstagramRelationUser[],
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      await tx.instagramRelation.deleteMany({
        where: { instagramAccountId: accountId, kind },
      });

      for (let i = 0; i < users.length; i += PERSIST_BATCH_SIZE) {
        const chunk = users.slice(i, i + PERSIST_BATCH_SIZE);
        await tx.instagramRelation.createMany({
          data: chunk.map((user) => ({
            instagramAccountId: accountId,
            kind,
            instagramPk: user.instagramPk,
            username: user.username,
            fullName: user.fullName,
            imageURL: user.imageURL,
            isVerified: user.isVerified,
            isPrivate: user.isPrivate,
          })),
        });
      }
    },
    { timeout: 120_000 },
  );
}

export async function syncWorkspaceRelationsAction(
  workspaceId: string,
): Promise<SyncWorkspaceRelationsResult> {
  const id = workspaceId.trim();
  if (!id) {
    return { ok: false, error: "Workspace inválido." };
  }

  const account = await prisma.instagramAccount.findUnique({
    where: { id },
    select: {
      username: true,
      instagramPk: true,
      followersCount: true,
      followingCount: true,
      status: true,
      lastRelationsSyncedAt: true,
      proxy: true,
    },
  });

  if (!account) {
    return { ok: false, error: "La cuenta no existe." };
  }
  if (account.status !== "ACTIVE") {
    return {
      ok: false,
      error: "La cuenta debe estar activa para sincronizar relaciones.",
    };
  }

  const cooldownMs = relationsSyncCooldownRemainingMs(
    account.lastRelationsSyncedAt,
  );
  if (cooldownMs > 0) {
    return { ok: false, error: formatRelationsSyncCooldownMessage(cooldownMs) };
  }

  let result;
  try {
    result = await fetchInstagramRelationsViaBrowser({
      accountId: id,
      username: account.username,
      instagramPk: account.instagramPk,
      expectedFollowersCount: account.followersCount,
      expectedFollowingCount: account.followingCount,
      proxy: account.proxy ? buildProxy(account.proxy) : undefined,
    });
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : "Error al sincronizar relaciones con el navegador.";
    return { ok: false, error: message };
  }

  const now = new Date();

  try {
    await persistRelationList(id, "FOLLOWER", result.followers);
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Error al guardar seguidores.";
    return { ok: false, error: message };
  }

  try {
    await persistRelationList(id, "FOLLOWING", result.following);
  } catch (e) {
    const message =
      e instanceof Error
        ? e.message
        : "Error al guardar seguidos (los seguidores sí se guardaron).";
    return { ok: false, error: message };
  }

  await prisma.instagramAccount.update({
    where: { id },
    data: { lastRelationsSyncedAt: now },
  });

  await prisma.instagramAccountLog.create({
    data: {
      instagramAccountId: id,
      event: "relations_synced",
      message: `Relaciones sincronizadas: ${result.followers.length} seguidores, ${result.following.length} seguidos.`,
      level: "INFO",
    },
  });

  revalidatePath(`/workspace/${id}/relations`);
  revalidatePath(`/workspace/${id}`);

  return {
    ok: true,
    followers: result.followers.length,
    following: result.following.length,
  };
}
