"use client";

import { AccountAvatar } from "@/components/account-avatar";
import { RemoveAccountButton } from "@/components/remove-account-button";
import { TwoFactorDialog } from "@/components/two-factor-dialog";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  ACCOUNT_STATUS_HINT,
  ACCOUNT_STATUS_LABEL,
  type AccountListEntry,
} from "@/lib/account-status";
import { cn } from "@/lib/utils";
import { ChevronRightIcon, KeyRoundIcon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { InstagramAccountStatus } from "../../generated/prisma";

function statusAccentClass(status: InstagramAccountStatus): string {
  switch (status) {
    case "ACTIVE":
      return "border-l-emerald-500";
    case "PENDING":
      return "border-l-sky-500";
    case "TWO_FACTOR_REQUIRED":
      return "border-l-amber-500";
    case "BLOCKED":
    case "DELETED":
      return "border-l-red-500/80";
    default:
      return "border-l-zinc-300";
  }
}

function statusBadgeClass(status: InstagramAccountStatus): string {
  switch (status) {
    case "ACTIVE":
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200";
    case "PENDING":
      return "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200";
    case "TWO_FACTOR_REQUIRED":
      return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200";
    case "BLOCKED":
    case "DELETED":
      return "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200";
    default:
      return "";
  }
}

type Props = {
  account: AccountListEntry;
};

export function AccountListItem({ account }: Props) {
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);

  const needsTwoFactor = account.status === "TWO_FACTOR_REQUIRED";
  const isActive = account.status === "ACTIVE";
  const isPending = account.status === "PENDING";
  const isDisabled =
    account.status === "BLOCKED" || account.status === "DELETED";

  const cardClassName = cn(
    "group relative flex w-full min-w-0 items-center gap-4 rounded-2xl border border-l-4 bg-white py-3.5 pr-3 pl-4 shadow-sm transition-all dark:bg-zinc-900",
    statusAccentClass(account.status),
    isActive &&
      "border-zinc-200 hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:hover:border-zinc-700",
    needsTwoFactor &&
      "border-amber-300/80 hover:border-amber-400 hover:bg-amber-50/40 dark:border-amber-800/60 dark:hover:bg-amber-950/30",
    !isActive && !needsTwoFactor && "border-zinc-200 dark:border-zinc-800",
    isPending && "opacity-90",
    isDisabled && "opacity-60",
    (isActive || needsTwoFactor) && "cursor-pointer",
  );

  const inner = (
    <>
      <AccountAvatar
        imageURL={account.imageURL}
        username={account.username}
        size={52}
        className={cn(isPending && "opacity-70")}
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={cn(
              "truncate text-base font-semibold text-zinc-900 dark:text-zinc-50",
              isDisabled && "line-through",
            )}
          >
            @{account.username}
          </span>
          <Badge
            variant="outline"
            className={cn(
              "shrink-0 font-normal",
              statusBadgeClass(account.status),
            )}
          >
            {ACCOUNT_STATUS_LABEL[account.status]}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-sm text-zinc-500 dark:text-zinc-400">
          {ACCOUNT_STATUS_HINT[account.status]}
        </p>
        {needsTwoFactor && account.statusReason ? (
          <p className="mt-1 line-clamp-2 text-xs text-amber-800 dark:text-amber-300">
            {account.statusReason}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {needsTwoFactor ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-medium text-white">
            <KeyRoundIcon className="size-3.5" aria-hidden />
            Código
          </span>
        ) : isPending ? (
          <Loader2Icon
            className="size-5 animate-spin text-sky-500"
            aria-label="Conectando"
          />
        ) : isActive ? (
          <ChevronRightIcon
            className="size-5 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-600 dark:group-hover:text-zinc-300"
            aria-hidden
          />
        ) : null}
      </div>
    </>
  );

  return (
    <li className="flex items-stretch gap-2">
      {isPending ? (
        <div className={cn(cardClassName, "pointer-events-none flex-1")}>
          {inner}
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/60 backdrop-blur-[1px] dark:bg-zinc-900/60">
            <Spinner />
          </div>
        </div>
      ) : needsTwoFactor ? (
        <button
          type="button"
          className={cn(cardClassName, "flex-1 text-left")}
          onClick={() => setTwoFactorOpen(true)}
        >
          {inner}
        </button>
      ) : isActive ? (
        <Link
          href={`/workspace/${account.id}`}
          className={cn(cardClassName, "flex-1")}
        >
          {inner}
        </Link>
      ) : (
        <div className={cn(cardClassName, "flex-1")} aria-disabled={isDisabled}>
          {inner}
        </div>
      )}

      {needsTwoFactor ? (
        <TwoFactorDialog
          open={twoFactorOpen}
          onOpenChange={setTwoFactorOpen}
          accountId={account.id}
          username={account.username}
          statusReason={account.statusReason}
        />
      ) : null}

      {isActive ? (
        <div className="flex shrink-0 items-center">
          <RemoveAccountButton
            accountId={account.id}
            username={account.username}
          />
        </div>
      ) : null}
    </li>
  );
}
