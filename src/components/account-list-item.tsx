"use client";

import { AccountAvatar } from "@/components/account-avatar";
import { RemoveAccountButton } from "@/components/remove-account-button";
import { TwoFactorDialog } from "@/components/two-factor-dialog";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";
import { KeyRoundIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { InstagramAccountStatus } from "../../generated/prisma";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

const STATUS_LABEL: Record<InstagramAccountStatus, string> = {
  ACTIVE: "Activa",
  PENDING: "Pendiente",
  TWO_FACTOR_REQUIRED: "2FA",
  BLOCKED: "Bloqueada",
  DELETED: "Eliminada",
};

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

type Account = {
  id: string;
  username: string;
  imageURL: string | null;
  status: InstagramAccountStatus;
  statusReason: string | null;
};

type Props = {
  account: Account;
};

export function AccountListItem({ account }: Props) {
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const needsTwoFactor = account.status === "TWO_FACTOR_REQUIRED";
  const isActive = account.status === "ACTIVE";
  const isPending = account.status === "PENDING";
  const isDisabled =
    account.status === "BLOCKED" || account.status === "DELETED";

  const cardClassName = cn(
    "flex min-w-0 flex-1 items-center justify-between gap-4 rounded-2xl border bg-white px-5 py-4 shadow-sm transition-colors dark:bg-zinc-900",
    needsTwoFactor &&
      "border-amber-500/60 ring-2 ring-amber-500/25 hover:border-amber-500/80 hover:bg-amber-50/50 dark:border-amber-500/40 dark:hover:bg-amber-950/20",
    isActive &&
      "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80",
    !needsTwoFactor && !isActive && "border-zinc-200 dark:border-zinc-800",
    isPending && "animate-pulse opacity-50",
    isDisabled && "cursor-not-allowed opacity-60 line-through",
  );

  const cardBody = (
    <>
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
            {needsTwoFactor ? (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                title="Se requiere código de autenticación"
              >
                <KeyRoundIcon className="size-3" aria-hidden />
                Código pendiente
              </span>
            ) : null}
          </div>
          <span className="mt-0.5 block truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
            workspace · {account.id}
          </span>
          {needsTwoFactor ? (
            <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
              Pulsa Entrar para introducir el código 2FA
            </p>
          ) : null}
        </div>
      </div>
      {needsTwoFactor ? (
        <button
          type="button"
          onClick={() => setTwoFactorOpen(true)}
          className="shrink-0 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-400"
        >
          Entrar
        </button>
      ) : (
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium",
            isActive
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              : "bg-zinc-300 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300",
          )}
          aria-hidden={!isActive}
        >
          Entrar
        </span>
      )}
    </>
  );

  return (
    <li className="relative flex items-center gap-2">
      {isPending ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-black/70">
          <Spinner />
        </div>
      ) : null}

      {isActive ? (
        <Link href={`/workspace/${account.id}`} className={cardClassName}>
          {cardBody}
        </Link>
      ) : (
        <div className={cardClassName}>{cardBody}</div>
      )}

      {isActive ? (
        <div className="flex shrink-0 items-center">
          <RemoveAccountButton
            accountId={account.id}
            username={account.username}
          />
        </div>
      ) : null}

      {needsTwoFactor ? (
        <TwoFactorDialog
          open={twoFactorOpen}
          onOpenChange={setTwoFactorOpen}
          accountId={account.id}
          username={account.username}
          statusReason={account.statusReason}
        />
      ) : null}
    </li>
  );
}
