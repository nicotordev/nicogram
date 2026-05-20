import { AccountAvatar } from "@/components/account-avatar";
import { Badge } from "@/components/ui/badge";
import { RelationWhitelistButton } from "@/components/workspace/relation-whitelist-button";
import { cn } from "@/lib/utils";
import type { WorkspaceRelationUser } from "@/lib/workspace-relations";
import { BadgeCheckIcon, ExternalLinkIcon, LockIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  user: WorkspaceRelationUser;
  workspaceId: string;
  canWhitelist: boolean;
};

export function RelationUserRow({ user, workspaceId, canWhitelist }: Props) {
  const label = user.fullName?.trim() || user.username;

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-white px-3 py-2.5 dark:bg-zinc-900",
        user.whitelisted
          ? "border-emerald-300/80 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/20"
          : "border-zinc-200 dark:border-zinc-800",
      )}
    >
      <AccountAvatar
        imageURL={user.imageURL}
        username={user.username}
        size={44}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate font-medium text-zinc-900 dark:text-zinc-50">
            {label}
          </p>
          {user.whitelisted ? (
            <Badge
              variant="outline"
              className="h-5 border-emerald-300 bg-emerald-50 px-1.5 text-[10px] text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
            >
              Protegido
            </Badge>
          ) : null}
          {user.isVerified ? (
            <Badge
              variant="secondary"
              className="h-5 gap-0.5 px-1.5 text-[10px]"
            >
              <BadgeCheckIcon className="size-3" />
            </Badge>
          ) : null}
          {user.isPrivate ? (
            <Badge variant="outline" className="h-5 gap-0.5 px-1.5 text-[10px]">
              <LockIcon className="size-3" />
            </Badge>
          ) : null}
        </div>
        <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
          @{user.username}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {canWhitelist ? (
          <RelationWhitelistButton
            workspaceId={workspaceId}
            relationId={user.id}
            username={user.username}
            whitelisted={user.whitelisted}
          />
        ) : null}
        <Link
          href={`https://www.instagram.com/${user.username}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
          aria-label={`Ver @${user.username} en Instagram`}
        >
          <ExternalLinkIcon className="size-4" />
        </Link>
      </div>
    </li>
  );
}
