"use client";

import { Input } from "@/components/ui/input";
import { RelationUserRow } from "@/components/workspace/relation-user-row";
import { RelationsPagination } from "@/components/workspace/relations-pagination";
import {
  RELATION_TAB_LABELS,
  type RelationListTab,
} from "@/lib/instagram-relations";
import type { WorkspaceRelationListPage } from "@/lib/workspace-relations";
import { SearchIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Props = {
  workspaceId: string;
  tab: RelationListTab;
  list: WorkspaceRelationListPage;
};

export function RelationsList({ workspaceId, tab, list }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const meta = RELATION_TAB_LABELS[tab];

  function submitSearch(formData: FormData) {
    const q = String(formData.get("q") ?? "").trim();
    const params = new URLSearchParams({ tab });
    if (q) params.set("q", q);
    startTransition(() => {
      router.push(`/workspace/${workspaceId}/relations?${params.toString()}`);
    });
  }

  return (
    <div className={`space-y-4 ${pending ? "opacity-60" : ""}`}>
      <form action={submitSearch} className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
        <Input
          type="search"
          name="q"
          defaultValue={list.search}
          placeholder="Buscar por usuario o nombre…"
          className="pl-9"
        />
      </form>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        {meta.description}
        {list.total > 0 ? (
          <>
            {" "}
            · mostrando {list.users.length.toLocaleString("es")} de{" "}
            {list.total.toLocaleString("es")}
          </>
        ) : null}
      </p>

      {list.users.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-700">
          <UsersIcon className="size-10 text-zinc-400" />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {list.total === 0
              ? "No hay datos. Sincroniza las listas desde Instagram."
              : "Ningún resultado para tu búsqueda."}
          </p>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {list.users.map((user) => (
              <RelationUserRow key={user.id} user={user} />
            ))}
          </ul>
          <RelationsPagination
            workspaceId={workspaceId}
            tab={tab}
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            search={list.search}
          />
        </>
      )}
    </div>
  );
}
