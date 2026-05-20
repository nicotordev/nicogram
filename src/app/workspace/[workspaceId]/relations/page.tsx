import { AccountAvatar } from "@/components/account-avatar";
import { RelationsList } from "@/components/workspace/relations-list";
import { RelationsPagination } from "@/components/workspace/relations-pagination";
import { RelationsSyncButton } from "@/components/workspace/relations-sync-button";
import { RelationsTabs } from "@/components/workspace/relations-tabs";
import {
  buildRelationsListHref,
  parseRelationListTab,
} from "@/lib/instagram-relations";
import {
  getWorkspaceRelationListPage,
  getWorkspaceRelationsSummary,
} from "@/lib/workspace-relations";
import { UsersIcon } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

type Props = {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ tab?: string; page?: string; q?: string }>;
};

export const maxDuration = 600;

function formatSyncedAt(d: Date | null) {
  if (!d) return null;
  return d.toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
}

export default async function WorkspaceRelationsPage({
  params,
  searchParams,
}: Props) {
  const { workspaceId } = await params;
  const { tab: tabParam, page: pageParam, q: searchParam } = await searchParams;
  const tab = parseRelationListTab(tabParam);
  const requestedPage = Math.max(1, Number(pageParam) || 1);
  const search = searchParam?.trim() ?? "";

  const [summary, list] = await Promise.all([
    getWorkspaceRelationsSummary(workspaceId),
    getWorkspaceRelationListPage(workspaceId, tab, {
      page: requestedPage,
      search,
    }),
  ]);
  if (!summary) notFound();

  if (list.totalPages > 0 && requestedPage !== list.page) {
    redirect(
      buildRelationsListHref(workspaceId, {
        tab,
        page: list.page,
        search,
      }),
    );
  }
  const profileFollowers = summary.followersCount ?? 0;
  const profileFollowing = summary.followingCount ?? 0;
  const listMayBeIncomplete =
    (profileFollowers > 0 &&
      summary.counts.followers < profileFollowers * 0.85) ||
    (profileFollowing > 0 &&
      summary.counts.following < profileFollowing * 0.85);
  const canSync = summary.status === "ACTIVE";
  const syncDisabledReason =
    summary.status !== "ACTIVE"
      ? "La cuenta debe estar activa (login completado)."
      : undefined;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white px-4 py-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <AccountAvatar
              imageURL={summary.imageURL}
              username={summary.username}
              size={48}
            />
            <div>
              <div className="flex items-center gap-2">
                <UsersIcon className="size-5 text-zinc-500" />
                <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  Audiencia
                </h1>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                @{summary.username}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RelationsSyncButton
              workspaceId={summary.id}
              disabled={!canSync}
              disabledReason={syncDisabledReason}
            />
            <Link
              href={`/workspace/${summary.id}`}
              className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Perfil
            </Link>
          </div>
        </div>
        {summary.lastRelationsSyncedAt ? (
          <p className="mx-auto mt-3 w-full max-w-4xl text-xs text-zinc-500 dark:text-zinc-400">
            Última sync de listas:{" "}
            {formatSyncedAt(summary.lastRelationsSyncedAt)}
            {profileFollowers > 0 || profileFollowing > 0 ? (
              <>
                {" "}
                · Instagram reporta {profileFollowers.toLocaleString("es")}{" "}
                seguidores y {profileFollowing.toLocaleString("es")} seguidos
              </>
            ) : null}
          </p>
        ) : (
          <p className="mx-auto mt-3 w-full max-w-4xl text-xs text-zinc-500 dark:text-zinc-400">
            Sincroniza para cargar seguidores y seguidos desde Instagram.
          </p>
        )}
        {listMayBeIncomplete ? (
          <p className="mx-auto mt-2 w-full max-w-4xl text-xs text-amber-700 dark:text-amber-300">
            La lista guardada está incompleta respecto al perfil. Vuelve a
            sincronizar (tarda más: hace scroll y pagina por API hasta ~15k por
            lista).
          </p>
        ) : null}
      </header>

      <section className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <RelationsTabs
          workspaceId={summary.id}
          activeTab={tab}
          counts={summary.counts}
        />
        <div className="mt-6 space-y-6">
          <RelationsList workspaceId={summary.id} tab={tab} list={list} />
          <RelationsPagination
            workspaceId={summary.id}
            tab={tab}
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            search={list.search}
          />
        </div>
      </section>
    </div>
  );
}
