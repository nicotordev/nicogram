"use client";

import { listInstagramAccountAction } from "@/actions/instagram-account";
import { AccountListItem } from "@/components/account-list-item";
import { Input } from "@/components/ui/input";
import {
  type AccountFilterTab,
  type AccountListEntry,
  countByTab,
  filterAccountsByTab,
  sortAccounts,
} from "@/lib/account-status";
import { cn } from "@/lib/utils";
import { RefreshCwIcon, SearchIcon, UsersIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { InstagramAccount } from "../../generated/prisma";

function toListEntry(account: InstagramAccount): AccountListEntry {
  return {
    id: account.id,
    username: account.username,
    imageURL: account.imageURL,
    status: account.status,
    statusReason: account.statusReason,
  };
}

const FILTER_TABS: { id: AccountFilterTab; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "active", label: "Activas" },
  { id: "pending", label: "Conectando" },
  { id: "attention", label: "Atención" },
];

type Props = {
  limit: number;
  offset: number;
  initialAccounts: AccountListEntry[];
  total: number;
};

export function AccountSelector({
  limit,
  offset,
  initialAccounts,
  total,
}: Props) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<AccountFilterTab>("all");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setAccounts(initialAccounts);
  }, [initialAccounts]);

  useEffect(() => {
    let isMounted = true;

    const refresh = async () => {
      setRefreshing(true);
      try {
        const { accounts: next } = await listInstagramAccountAction(
          limit,
          offset,
        );
        if (isMounted) setAccounts(next.map(toListEntry));
      } finally {
        if (isMounted) setRefreshing(false);
      }
    };

    refresh();
    const intervalId = setInterval(refresh, 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [limit, offset]);

  const counts = useMemo(() => countByTab(accounts), [accounts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = filterAccountsByTab(accounts, tab);
    if (q) {
      list = list.filter(
        (a) =>
          a.username.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q),
      );
    }
    return sortAccounts(list);
  }, [accounts, tab, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar por @usuario…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 border-zinc-200 bg-white pl-9 dark:border-zinc-800 dark:bg-zinc-900"
            aria-label="Buscar cuenta"
          />
        </div>
        <p
          className={cn(
            "flex shrink-0 items-center justify-end gap-1.5 text-xs text-muted-foreground",
            refreshing && "text-foreground",
          )}
        >
          <RefreshCwIcon
            className={cn("size-3.5", refreshing && "animate-spin")}
            aria-hidden
          />
          {refreshing ? "Actualizando…" : "Auto-actualización · 5 s"}
        </p>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filtrar por estado"
      >
        {FILTER_TABS.map(({ id, label }) => {
          const count = counts[id];
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800",
              )}
            >
              {label}
              <span
                className={cn(
                  "tabular-nums text-xs",
                  active ? "opacity-80" : "opacity-60",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-zinc-700 dark:bg-zinc-900/50">
          <UsersIcon className="size-10 text-zinc-400" />
          <div>
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {accounts.length === 0
                ? "Aún no hay cuentas"
                : "Ninguna cuenta coincide"}
            </p>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {accounts.length === 0
                ? "Añade la primera cuenta de Instagram para empezar."
                : "Prueba otro filtro o término de búsqueda."}
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((account) => (
            <AccountListItem key={account.id} account={account} />
          ))}
        </ul>
      )}

      {total > limit ? (
        <p className="text-center text-xs text-muted-foreground">
          Mostrando {accounts.length} de {total} cuentas en esta página
        </p>
      ) : null}
    </div>
  );
}
