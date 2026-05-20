import type { InstagramAccountStatus } from "../../generated/prisma";

export type AccountListEntry = {
  id: string;
  username: string;
  imageURL: string | null;
  status: InstagramAccountStatus;
  statusReason: string | null;
};

export const ACCOUNT_STATUS_LABEL: Record<InstagramAccountStatus, string> = {
  ACTIVE: "Activa",
  PENDING: "Conectando",
  TWO_FACTOR_REQUIRED: "Requiere 2FA",
  BLOCKED: "Bloqueada",
  DELETED: "Eliminada",
};

export const ACCOUNT_STATUS_HINT: Record<InstagramAccountStatus, string> = {
  ACTIVE: "Abrir workspace",
  PENDING: "Iniciando sesión automática…",
  TWO_FACTOR_REQUIRED: "Introduce el código de verificación",
  BLOCKED: "No se puede usar esta cuenta",
  DELETED: "Cuenta eliminada",
};

/** Prioridad en el listado (menor = más arriba). */
export const ACCOUNT_STATUS_SORT: Record<InstagramAccountStatus, number> = {
  TWO_FACTOR_REQUIRED: 0,
  PENDING: 1,
  ACTIVE: 2,
  BLOCKED: 3,
  DELETED: 4,
};

export type AccountFilterTab = "all" | "active" | "pending" | "attention";

export function sortAccounts(accounts: AccountListEntry[]): AccountListEntry[] {
  return [...accounts].sort((a, b) => {
    const order = ACCOUNT_STATUS_SORT[a.status] - ACCOUNT_STATUS_SORT[b.status];
    if (order !== 0) return order;
    return a.username.localeCompare(b.username, "es");
  });
}

export function filterAccountsByTab(
  accounts: AccountListEntry[],
  tab: AccountFilterTab,
): AccountListEntry[] {
  switch (tab) {
    case "active":
      return accounts.filter((a) => a.status === "ACTIVE");
    case "pending":
      return accounts.filter((a) => a.status === "PENDING");
    case "attention":
      return accounts.filter(
        (a) =>
          a.status === "TWO_FACTOR_REQUIRED" ||
          a.status === "BLOCKED" ||
          a.status === "DELETED",
      );
    default:
      return accounts;
  }
}

export function countByTab(accounts: AccountListEntry[]) {
  return {
    all: accounts.length,
    active: accounts.filter((a) => a.status === "ACTIVE").length,
    pending: accounts.filter((a) => a.status === "PENDING").length,
    attention: accounts.filter(
      (a) =>
        a.status === "TWO_FACTOR_REQUIRED" ||
        a.status === "BLOCKED" ||
        a.status === "DELETED",
    ).length,
  };
}
