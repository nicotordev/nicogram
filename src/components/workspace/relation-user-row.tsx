import { AccountAvatar } from "@/components/account-avatar";
import { Badge } from "@/components/ui/badge";
import type { WorkspaceRelationUser } from "@/lib/workspace-relations";
import { BadgeCheckIcon, ExternalLinkIcon, LockIcon } from "lucide-react";
import Link from "next/link";

type Props = {
  user: WorkspaceRelationUser;
};

export function RelationUserRow({ user }: Props) {
  const label = user.fullName?.trim() || user.username;

  return (
    <li className="flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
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
      <Link
        href={`https://www.instagram.com/${user.username}/`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
        aria-label={`Ver @${user.username} en Instagram`}
      >
        <ExternalLinkIcon className="size-4" />
      </Link>
    </li>
  );
}
