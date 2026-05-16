import { AccountAvatar } from "@/components/account-avatar";
import AddAccountDialog from "@/components/add-account-dialog";
import { RemoveAccountButton } from "@/components/remove-account-button";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { prisma } from "@/lib/prisma";
import type { VariantProps } from "class-variance-authority";
import Link from "next/link";
import type {
  InstagramAccount,
  InstagramAccountStatus,
} from "../../generated/prisma";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";

type AccountOption = Pick<
  InstagramAccount,
  "id" | "username" | "imageURL" | "status"
>;

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const STATUS_LABEL = {
  ACTIVE: "Activa",
  PENDING: "Pendiente",
  BLOCKED: "Bloqueada",
  DELETED: "Eliminada",
} as const satisfies Record<InstagramAccountStatus, string>;

function statusBadgeVariant(status: InstagramAccountStatus): BadgeVariant {
  switch (status) {
    case "ACTIVE":
      return "default";
    case "PENDING":
      return "secondary";
    case "BLOCKED":
    case "DELETED":
      return "destructive";
  }
}

export default async function Home() {
  const accounts: AccountOption[] = await prisma.instagramAccount.findMany({
    orderBy: { username: "asc" },
    select: { id: true, username: true, imageURL: true, status: true },
  });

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
                  <div className="absolute left-0 top-0 bg-black w-full h-full flex items-center justify-center">
                    <Spinner />
                  </div>
                )}
                <Link
                  href={
                    account.status === "ACTIVE"
                      ? `/workspace/${account.id}`
                      : "#"
                  }
                  style={{}}
                  className={cn(
                    "flex min-w-0 flex-1 items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80",
                    account.status === "PENDING" &&
                      "opacity-50 cursor-not-allowed animate-pulse",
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
