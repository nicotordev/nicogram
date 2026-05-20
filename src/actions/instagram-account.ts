"use server";

import { encryptCredential } from "@/lib/crypto-password";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { Prisma, type InstagramAccount } from "../../generated/prisma";

export type CreateInstagramAccountResult =
  | { ok: true }
  | { ok: false; error: string };

export async function createInstagramAccountAction(
  formData: FormData,
): Promise<CreateInstagramAccountResult> {
  const rawUser = String(formData.get("username") ?? "")
    .trim()
    .replace(/^@+/, "");
  const password = String(formData.get("password") ?? "");
  const rawUrl = String(formData.get("imageURL") ?? "").trim();

  if (!rawUser) {
    return { ok: false, error: "El usuario es obligatorio." };
  }
  if (!password) {
    return { ok: false, error: "La contraseña es obligatoria." };
  }

  let imageURL: string | null = null;
  if (rawUrl) {
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== "http:" && u.protocol !== "https:") {
        throw new Error("protocol");
      }
      imageURL = rawUrl;
    } catch {
      return {
        ok: false,
        error: "La URL de imagen debe ser http o https.",
      };
    }
  }

  let encrypted: ReturnType<typeof encryptCredential>;
  try {
    encrypted = encryptCredential(password);
  } catch {
    return {
      ok: false,
      error:
        "No se pudo cifrar la contraseña. Comprueba que SECRET_KEY está definida en el servidor.",
    };
  }

  try {
    await prisma.instagramAccount.create({
      data: {
        username: rawUser,
        passwordCipher: encrypted.passwordCipher,
        passwordIv: encrypted.passwordIv,
        passwordAuthTag: encrypted.passwordAuthTag,
        imageURL,
        status: "PENDING",
        loginJobs: {
          create: { status: "QUEUED" },
        },
        logs: {
          create: {
            event: "account_created",
            message: "Cuenta registrada; pendiente de login automático.",
          },
        },
      },
    });
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return {
        ok: false,
        error: "Ya existe una cuenta con ese nombre de usuario.",
      };
    }
    return { ok: false, error: "No se pudo crear la cuenta." };
  }
}

export type DeleteInstagramAccountResult =
  | { ok: true }
  | { ok: false; error: string };

export async function deleteInstagramAccountAction(
  accountId: string,
): Promise<DeleteInstagramAccountResult> {
  const id = accountId.trim();
  if (!id) {
    return { ok: false, error: "Identificador inválido." };
  }

  try {
    await prisma.instagramAccount.delete({ where: { id } });
    revalidatePath("/");
    revalidatePath(`/workspace/${id}`);
    revalidatePath(`/workspace/${id}/settings`);
    return { ok: true };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2025"
    ) {
      return { ok: false, error: "La cuenta ya no existe." };
    }
    return { ok: false, error: "No se pudo eliminar la cuenta." };
  }
}

export type InstagramAccountStatusCounts = {
  total: number;
  active: number;
  pending: number;
  attention: number;
};

export async function getInstagramAccountStatusCountsAction(): Promise<InstagramAccountStatusCounts> {
  const rows = await prisma.instagramAccount.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  let active = 0;
  let pending = 0;
  let attention = 0;

  for (const row of rows) {
    const n = row._count._all;
    if (row.status === "ACTIVE") active = n;
    else if (row.status === "PENDING") pending = n;
    else if (
      row.status === "TWO_FACTOR_REQUIRED" ||
      row.status === "BLOCKED" ||
      row.status === "DELETED"
    ) {
      attention += n;
    }
  }

  const total = rows.reduce((sum, row) => sum + row._count._all, 0);

  return { total, active, pending, attention };
}

export async function listInstagramAccountAction(
  limit: number,
  offset: number,
): Promise<{
  accounts: InstagramAccount[];
  total: number;
}> {
  const [accounts, total] = await Promise.all([
    prisma.instagramAccount.findMany({
      orderBy: { createdAt: "desc" },
      skip: offset,
      take: limit,
    }),
    prisma.instagramAccount.count(),
  ]);
  return { accounts, total };
}
