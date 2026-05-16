import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import type { RelationListTab } from "@/lib/instagram-relations";

type Props = {
  workspaceId: string;
  tab: RelationListTab;
  page: number;
  totalPages: number;
  total: number;
  search?: string;
};

function buildHref(
  workspaceId: string,
  tab: RelationListTab,
  page: number,
  search?: string,
): string {
  const params = new URLSearchParams({ tab });
  if (page > 1) params.set("page", String(page));
  const q = search?.trim();
  if (q) params.set("q", q);
  return `/workspace/${workspaceId}/relations?${params.toString()}`;
}

export function RelationsPagination({
  workspaceId,
  tab,
  page,
  totalPages,
  total,
  search,
}: Props) {
  if (totalPages <= 1) return null;

  const prevPage = Math.max(1, page - 1);
  const nextPage = Math.min(totalPages, page + 1);

  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, page + 2);
  const pages: number[] = [];
  for (let p = windowStart; p <= windowEnd; p++) pages.push(p);

  return (
    <div className="flex flex-col items-center gap-3 pt-6">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        {total.toLocaleString("es")} en total · página {page} de {totalPages}
      </p>
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href={buildHref(workspaceId, tab, prevPage, search)}
              text="Anterior"
              aria-disabled={page <= 1}
              className={
                page <= 1 ? "pointer-events-none opacity-50" : undefined
              }
            />
          </PaginationItem>
          {pages.map((p) => (
            <PaginationItem key={p}>
              <PaginationLink
                href={buildHref(workspaceId, tab, p, search)}
                isActive={p === page}
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              href={buildHref(workspaceId, tab, nextPage, search)}
              text="Siguiente"
              aria-disabled={page >= totalPages}
              className={
                page >= totalPages
                  ? "pointer-events-none opacity-50"
                  : undefined
              }
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
