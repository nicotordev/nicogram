"use client";

import { formatCount } from "@/lib/format-count";
import {
  RELATION_TAB_LABELS,
  type RelationListTab,
} from "@/lib/instagram-relations";
import Link from "next/link";

type Props = {
  workspaceId: string;
  activeTab: RelationListTab;
  counts: {
    followers: number;
    following: number;
    fans: number;
    rockstars: number;
  };
};

const TAB_ORDER: RelationListTab[] = [
  "followers",
  "following",
  "fans",
  "rockstars",
];

export function RelationsTabs({ workspaceId, activeTab, counts }: Props) {
  const base = `/workspace/${workspaceId}/relations`;

  function countFor(tab: RelationListTab): number {
    return counts[tab];
  }

  return (
    <nav className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
      {TAB_ORDER.map((tab) => {
        const active = tab === activeTab;
        const meta = RELATION_TAB_LABELS[tab];
        return (
          <Link
            key={tab}
            href={`${base}?tab=${tab}`}
            scroll={false}
            data-active={active}
            title={meta.description}
            className="rounded-full border border-transparent px-3 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 data-[active=true]:border-zinc-300 data-[active=true]:bg-zinc-900 data-[active=true]:text-white dark:text-zinc-400 dark:hover:bg-zinc-800 dark:data-[active=true]:border-zinc-600 dark:data-[active=true]:bg-zinc-100 dark:data-[active=true]:text-zinc-900"
          >
            {meta.label}
            <span className="ml-1.5 tabular-nums opacity-80">
              {formatCount(countFor(tab))}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
