import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RelationsList } from "@/components/workspace/relations-list";
import { RelationsPagination } from "@/components/workspace/relations-pagination";
import { RelationsSyncButton } from "@/components/workspace/relations-sync-button";
import { RelationsTabs } from "@/components/workspace/relations-tabs";
import { WorkspacePage } from "@/components/workspace/workspace-page";
import {
  buildRelationsListHref,
  parseRelationListTab,
} from "@/lib/instagram-relations";
import {
  getWorkspaceRelationListPage,
  getWorkspaceRelationsSummary,
} from "@/lib/workspace-relations";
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
    <WorkspacePage
      title="Audiencia"
      description="Seguidores, seguidos, fans y rockstars sincronizados desde Instagram."
      actions={
        <RelationsSyncButton
          workspaceId={summary.id}
          disabled={!canSync}
          disabledReason={syncDisabledReason}
        />
      }
    >
      <Card className="gap-0 py-0">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="text-base">Estado de sincronización</CardTitle>
          <CardDescription>
            {summary.lastRelationsSyncedAt ? (
              <>
                Última sync: {formatSyncedAt(summary.lastRelationsSyncedAt)}
                {profileFollowers > 0 || profileFollowing > 0 ? (
                  <>
                    {" "}
                    · Instagram reporta {profileFollowers.toLocaleString(
                      "es",
                    )}{" "}
                    seguidores y {profileFollowing.toLocaleString("es")}{" "}
                    seguidos
                  </>
                ) : null}
              </>
            ) : (
              "Aún no has sincronizado las listas de esta cuenta."
            )}
          </CardDescription>
          {listMayBeIncomplete ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              La lista guardada está incompleta respecto al perfil. Vuelve a
              sincronizar (hace scroll y pagina por API hasta ~15k por lista).
            </p>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          <RelationsTabs
            workspaceId={summary.id}
            activeTab={tab}
            counts={summary.counts}
          />
          <RelationsList workspaceId={summary.id} tab={tab} list={list} />
          <RelationsPagination
            workspaceId={summary.id}
            tab={tab}
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            search={list.search}
          />
        </CardContent>
      </Card>
    </WorkspacePage>
  );
}
