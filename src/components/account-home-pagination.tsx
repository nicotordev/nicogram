import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  page: number;
  limit: number;
  total: number;
};

export function AccountHomePagination({ page, limit, total }: Props) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;

  const prevPage = page > 1 ? page - 1 : null;
  const nextPage = page < totalPages ? page + 1 : null;

  function href(p: number) {
    const params = new URLSearchParams();
    if (p > 1) params.set("page", String(p));
    if (limit !== 20) params.set("limit", String(limit));
    const q = params.toString();
    return q ? `/?${q}` : "/";
  }

  return (
    <nav
      className="flex items-center justify-between gap-4 border-t border-zinc-200 pt-4 dark:border-zinc-800"
      aria-label="Paginación de cuentas"
    >
      {prevPage ? (
        <Button
          variant="outline"
          size="sm"
          render={<Link href={href(prevPage)} />}
        >
          <ChevronLeftIcon className="size-4" />
          Anterior
        </Button>
      ) : (
        <span />
      )}
      <p className="text-center text-xs text-muted-foreground">
        Página {page} de {totalPages}
      </p>
      {nextPage ? (
        <Button
          variant="outline"
          size="sm"
          render={<Link href={href(nextPage)} />}
        >
          Siguiente
          <ChevronRightIcon className="size-4" />
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
