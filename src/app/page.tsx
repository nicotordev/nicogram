import { listInstagramAccountAction } from "@/actions/instagram-account";
import { AccountAvatar } from "@/components/account-avatar";
import AddAccountDialog from "@/components/add-account-dialog";
import { RemoveAccountButton } from "@/components/remove-account-button";
import { TwoFactorForm } from "@/components/two-factor-form";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import type { VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { InstagramAccountStatus } from "../../generated/prisma";
import { cn } from "@/lib/utils";

// Props type accepting a promise containing pagination params
type Props = {
  searchParams: Promise<{ page?: string; limit?: string }>;
};

// Badge variants for status
type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

// Map status values to display labels
const STATUS_LABEL: Record<InstagramAccountStatus, string> = {
  ACTIVE: "Activa",
  PENDING: "Pendiente",
  TWO_FACTOR_REQUIRED: "2FA",
  BLOCKED: "Bloqueada",
  DELETED: "Eliminada",
};

// Map status values to badge variants
function statusBadgeVariant(status: InstagramAccountStatus): BadgeVariant {
  switch (status) {
    case "ACTIVE":
      return "default";
    case "PENDING":
      return "secondary";
    case "TWO_FACTOR_REQUIRED":
      return "outline";
    case "BLOCKED":
    case "DELETED":
      return "destructive";
    default:
      return "default";
  }
}

// Main page component
export default async function Home({ searchParams }: Props) {
  const params = await searchParams;

  const pageNum = Number(params.page ?? "1");
  const limitNum = Number(params.limit ?? "10");
  const offset = (pageNum - 1) * limitNum;

  const { accounts } = await listInstagramAccountAction(limitNum, offset);

  return (
    <div className="flex min-h-full flex-1 flex-col items-center px-4 py-16 font-sans">
      <main className="w-full max-w-lg">
        <div className="mb-10 flex flex-col gap-4 text-center sm:flex-row sm:items-start sm:justify-between sm:text-left">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Nicogram
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Elige una cuenta
            </h1>
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Selecciona una cuenta de Instagram para entrar a su workspace. El
              id del workspace coincide con el id del usuario en la base de
              datos.
            </p>
          </div>
          <div className="flex shrink-0 justify-center sm:justify-end sm:pt-1">
            <AddAccountDialog />
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No hay cuentas disponibles
            </p>
            <AddAccountDialog />
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {accounts.map((account) => (
              <li key={account.id} className="flex gap-2 items-center relative">
                {account.status === "PENDING" && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/70">
                    <Spinner />
                  </div>
                )}
                {account.status === "TWO_FACTOR_REQUIRED" && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/60 p-3">
                    <TwoFactorForm
                      accountId={account.id}
                      username={account.username}
                      statusReason={account.statusReason}
                    />
                  </div>
                )}
                <Link
                  href={
                    account.status === "ACTIVE"
                      ? `/workspace/${account.id}`
                      : "#"
                  }
                  className={cn(
                    "flex min-w-0 flex-1 items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80",
                    (account.status === "PENDING" ||
                      account.status === "TWO_FACTOR_REQUIRED") &&
                      "opacity-50 cursor-not-allowed",
                    account.status === "PENDING" && "animate-pulse",
                    (account.status === "BLOCKED" ||
                      account.status === "DELETED") &&
                      "opacity-60 cursor-not-allowed line-through",
                  )}
                  tabIndex={account.status === "ACTIVE" ? 0 : -1}
                  aria-disabled={account.status !== "ACTIVE"}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <AccountAvatar
                      imageURL={account.imageURL}
                      username={account.username}
                      size={48}
                    />
                    <div className="min-w-0 text-left">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="min-w-0 truncate text-base font-semibold text-zinc-900 dark:text-zinc-50">
                          @{account.username}
                        </span>
                        <Badge
                          variant={statusBadgeVariant(account.status)}
                          className="shrink-0"
                        >
                          {STATUS_LABEL[account.status]}
                        </Badge>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        workspace · {account.id}
                      </span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium",
                      account.status === "ACTIVE"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "bg-zinc-300 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300",
                    )}
                    aria-hidden={account.status !== "ACTIVE"}
                  >
                    Entrar
                  </span>
                </Link>
                {account.status === "ACTIVE" && (
                  <div className="flex shrink-0 items-center">
                    <RemoveAccountButton
                      accountId={account.id}
                      username={account.username}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
